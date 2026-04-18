import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ObjectId } from "mongodb";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();
    const { emailDraft } = body;

    const db = await getDb();
    
    const result = await db.collection("leads").updateOne(
      { _id: new ObjectId(id) },
      { 
        $set: { 
          emailDraft,
          updatedAt: new Date()
        }
      }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Fetch and return the updated lead
    const updatedLead = await db.collection("leads").findOne({ _id: new ObjectId(id) });
    
    return NextResponse.json(updatedLead);
  } catch (error) {
    console.error("Update Lead Error:", error);
    return NextResponse.json({ error: "Failed to update lead" }, { status: 500 });
  }
}
