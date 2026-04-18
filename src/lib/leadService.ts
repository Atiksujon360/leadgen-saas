import { getDb } from "./db";
import { ObjectId } from "mongodb";

export interface Lead {
  _id?: ObjectId | string;
  name: string;
  email: string;
  status: "NEW" | "IN_PROGRESS" | "COMPLETED";
  attemptCount: number;
  analysis: Record<string, any>;
  emailMeta: {
    emailSent: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

export async function createLead(data: { name: string; email: string }) {
  const db = await getDb();
  const now = new Date();
  
  const lead: Omit<Lead, "_id"> = {
    ...data,
    status: "NEW",
    attemptCount: 0,
    analysis: {},
    emailMeta: {
      emailSent: false,
    },
    createdAt: now,
    updatedAt: now,
  };

  const result = await db.collection("leads").insertOne(lead);
  return { ...lead, _id: result.insertedId };
}

export async function getLeads() {
  const db = await getDb();
  return db.collection("leads")
    .find({})
    .sort({ createdAt: -1 })
    .toArray();
}
