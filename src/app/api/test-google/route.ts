import { NextResponse } from "next/server";

export async function GET() {
  try {
    const apiKey = process.env.GOOGLE_API_KEY;
    
    if (!apiKey) {
      return NextResponse.json({ error: "GOOGLE_API_KEY not configured" }, { status: 500 });
    }

    // Test with a simple query
    const testQuery = "restaurant in Kuala Lumpur";
    const apiUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(testQuery)}&key=${apiKey}`;
    
    console.log("Testing Google API with URL:", apiUrl);
    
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
    
    console.log("Test API Response Status:", data.status);
    console.log("Test API Results Count:", data.results?.length);

    return NextResponse.json({
      success: true,
      status: data.status,
      resultsCount: data.results?.length,
      hasResults: data.results && data.results.length > 0,
      errorMessage: data.error_message,
      fullResponse: data
    });

  } catch (error) {
    console.error("Test Google API Error:", error);
    return NextResponse.json({ 
      error: "Test failed", 
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
