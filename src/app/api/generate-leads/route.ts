import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ObjectId } from "mongodb";
import { generateEmailDraft } from "@/lib/ai";

export async function POST() {
  try {
    const apiKey = process.env.GOOGLE_API_KEY;
    
    if (!apiKey) {
      return NextResponse.json({ error: "GOOGLE_API_KEY not configured" }, { status: 500 });
    }

    // 1. Pick random category and location
    const categories = ["cafe", "restaurant", "clinic", "tuition centre"];
    const locations = ["Kuala Lumpur", "Petaling Jaya", "Penang", "Johor Bahru"];
    
    const category = categories[Math.floor(Math.random() * categories.length)];
    const location = locations[Math.floor(Math.random() * locations.length)];
    
    console.log(`Searching for: ${category} in ${location}`);

    // 2. Call Google Places API (text search)
    const query = `${category} in ${location}`;
    const apiUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&key=${apiKey}`;
    
    console.log("API URL:", apiUrl);
    console.log("API Key exists:", !!apiKey);
    
    const response = await fetch(apiUrl);

    if (!response.ok) {
      console.error("HTTP Error:", response.status, response.statusText);
      return NextResponse.json({ 
        error: "HTTP request failed", 
        status: response.status,
        statusText: response.statusText 
      }, { status: 500 });
    }

    const data = await response.json();

    console.log("FULL RESPONSE:", data);
    console.log("RESULTS:", data.results);
    console.log("RESULT COUNT:", data.results?.length);

    if (data.status !== "OK") {
      console.error("Google API Error:", data.status, data.error_message);
      return NextResponse.json({ 
        error: "Google Places API error", 
        details: data.status,
        errorMessage: data.error_message 
      }, { status: 500 });
    }

    // 3. Collect all results (handling pagination)
    let allPlaces = [...data.results];
    
    // Check for next page and fetch if available
    if (data.next_page_token) {
      console.log("Fetching next page of results...");
      
      // Wait 2 seconds as required by Google Places API
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const nextPageResponse = await fetch(
        `https://maps.googleapis.com/maps/api/place/textsearch/json?pagetoken=${data.next_page_token}&key=${apiKey}`
      );
      
      const nextPageData = await nextPageResponse.json();
      
      if (nextPageData.status === "OK" && nextPageData.results) {
        allPlaces = [...allPlaces, ...nextPageData.results];
        console.log(`Fetched ${nextPageData.results.length} additional results`);
      }
    }

    // 4. Limit to 5 results from all available places
    const places = allPlaces.slice(0, 5);

    const db = await getDb();
    const now = new Date();
    const insertedLeads = [];
    let skippedCount = 0;

    for (const place of places) {
      // 5. Extract fields
      const placeId = place.place_id;
      const name = place.name;
      const formattedAddress = place.formatted_address;
      const rating = place.rating || null;
      let email = "";

      // 6. Check for duplicates using place_id
      const existing = await db.collection("leads").findOne({ placeId });
      
      if (existing) {
        skippedCount++;
        console.log(`Skipped duplicate: ${name} (place_id: ${placeId})`);
        continue; // Skip duplicate
      }

      // 7. Extract website and email
      console.log(`Processing place: ${name}`);
      console.log(`Has website: ${!!place.website}`);
      console.log(`Website URL: ${place.website}`);
      
      if (place.website) {
        try {
          console.log(`Fetching website: ${place.website}`);
          const websiteResponse = await fetch(place.website);
          const html = await websiteResponse.text();
          
          console.log(`Website fetched successfully, HTML length: ${html.length}`);
          
          // Extract email using regex
          const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/;
          const emailMatch = html.match(emailRegex);
          
          if (emailMatch) {
            email = emailMatch[0];
            console.log(`Found email: ${email}`);
          } else {
            console.log(`No email found in website for ${name}`);
          }
        } catch (error) {
          console.error(`Failed to fetch website for ${name}:`, error);
        }
      } else {
        console.log(`No website for ${name}`);
      }

      // 8. Create lead even without website (for testing)
      console.log(`Email found for ${name}: ${!!email}`);
      
      // Generate email draft
      const emailDraft = generateEmailDraft({
        name: name,
        rating: rating
      });
      console.log(`Generated email draft for ${name}:`, emailDraft);
      
      // For now, create leads even without email to test the system
      // In production, you might want to require email
      if (email || !place.website) {
        // Use a placeholder email if no email found
        const finalEmail = email || `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`;
        console.log(`Using email: ${finalEmail}`);
        const lead = {
          name,
          email: finalEmail,
          status: "NEW",
          attemptCount: 0,
          placeId,
          formattedAddress,
          location: place.formatted_address || "",
          rating,
          emailDraft: {
            subject: emailDraft.subject,
            body: emailDraft.body
          },
          analysis: {
            hasWebsite: !!place.website,
            isSocialOnly: false,
          },
          emailMeta: {
            emailSent: false,
          },
          createdAt: now,
          updatedAt: now,
        };

        const result = await db.collection("leads").insertOne(lead);
        insertedLeads.push({ ...lead, _id: result.insertedId });
        console.log(`✅ Inserted: ${name} (place_id: ${placeId})`);
      } else {
        console.log(`❌ Skipped ${name}: No email found and has website`);
      }
    }

    const insertedCount = insertedLeads.length;
    console.log(`📊 Generation complete: ${insertedCount} inserted, ${skippedCount} skipped`);

    return NextResponse.json({ 
      inserted: insertedCount,
      skipped: skippedCount,
      message: `Generated ${insertedCount} leads, skipped ${skippedCount} duplicates/invalid`,
      debug: {
        totalPlacesProcessed: places.length,
        hasWebsites: places.filter(p => !!p.website).length,
        noWebsites: places.filter(p => !p.website).length
      }
    }, { status: 201 });

  } catch (error) {
    console.error("Generate Leads Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
