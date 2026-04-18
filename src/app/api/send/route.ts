import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { sendEmail } from "@/lib/email";

export async function POST() {
  try {
    const db = await getDb();
    
    // 1. Atomic findOneAndUpdate
    const lead = await db.collection("leads").findOneAndUpdate(
      { 
        status: "NEW", 
        "emailMeta.emailSent": false 
      },
      { 
        $set: { 
          status: "PROCESSING",
          updatedAt: new Date()
        } 
      },
      { returnDocument: "after" }
    );

    if (!lead) {
      return NextResponse.json({ message: "No leads to process" }, { status: 404 });
    }

    try {
      // 2. Use email draft if available, otherwise generate fallback
      const subject = lead.emailDraft?.subject || "Quick idea for your business";
      const html = lead.emailDraft?.body || `
        <p>Hi ${lead.name},</p>
        <p>I had a quick idea for your business that I'd love to share with you.</p>
        <p>Would you be open to a brief conversation this week?</p>
        <p>Best regards</p>
      `;

      // 3. Send email via Resend
      const messageId = await sendEmail({
        to: lead.email,
        subject,
        body: html,
      });

      // 4. Success update
      await db.collection("leads").updateOne(
        { _id: lead._id },
        {
          $set: {
            status: "SENT",
            "emailMeta.emailSent": true,
            "emailMeta.lastMessageId": messageId,
            lastContactedAt: new Date(),
            updatedAt: new Date()
          }
        }
      );

      return NextResponse.json({ 
        message: "Email sent successfully", 
        leadId: lead._id 
      });

    } catch (sendError) {
      // 5. Failure update
      await db.collection("leads").updateOne(
        { _id: lead._id },
        {
          $set: {
            status: "FAILED",
            updatedAt: new Date()
          },
          $inc: { attemptCount: 1 }
        }
      );

      return NextResponse.json({ 
        error: "Failed to send email", 
        leadId: lead._id 
      }, { status: 500 });
    }

  } catch (error) {
    console.error("API Send Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
