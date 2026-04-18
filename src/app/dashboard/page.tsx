"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmailPreviewModal } from "@/components/email-preview-modal";

type LeadStatus = "NEW" | "SENT" | "FAILED";

interface Lead {
  id: string;
  name: string;
  email: string;
  status: LeadStatus;
  createdAt: string;
  location?: string;
  emailDraft?: {
    subject: string;
    body: string;
  };
}

function getStatusBadgeStyle(status: LeadStatus) {
  switch (status) {
    case "NEW":
      return "bg-gray-500 hover:bg-gray-600";
    case "SENT":
      return "bg-green-500 hover:bg-green-600";
    case "FAILED":
      return "bg-red-500 hover:bg-red-600";
    default:
      return "";
  }
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function DashboardPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  async function fetchLeads() {
    try {
      const response = await fetch("/api/leads");
      const data = await response.json();
      setLeads(data);
    } catch (error) {
      console.error("Failed to fetch leads:", error);
    }
  }

  useEffect(() => {
    fetchLeads().finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      setName("");
      setEmail("");
      await fetchLeads();
    } catch (error) {
      console.error("Failed to add lead:", error);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSend(leadId: string) {
    setSendingId(leadId);
    try {
      const response = await fetch("/api/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      if (response.ok) {
        await fetchLeads();
      }
    } catch (error) {
      console.error("Failed to send lead:", error);
    } finally {
      setSendingId(null);
    }
  }

  async function handleGenerateLeads() {
    setGenerating(true);
    try {
      const response = await fetch("/api/generate-leads", {
        method: "POST",
      });
      if (response.ok) {
        await fetchLeads();
      }
    } catch (error) {
      console.error("Failed to generate leads:", error);
    } finally {
      setGenerating(false);
    }
  }

  function handlePreviewEmail(lead: Lead) {
    setSelectedLead(lead);
    setEmailModalOpen(true);
  }

  async function handleSaveEmailDraft(leadId: string, subject: string, body: string) {
    try {
      await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          emailDraft: { subject, body }
        }),
      });
      await fetchLeads();
    } catch (error) {
      console.error("Failed to save email draft:", error);
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Lead Dashboard</h1>
          <p className="text-muted-foreground">
            Manage and track your leads
          </p>
        </div>
        <Button onClick={handleGenerateLeads} disabled={generating}>
          {generating ? "Generating..." : "Generate Leads"}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{leads.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sent Leads</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {leads.filter((lead) => lead.status === "SENT").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Leads</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {leads.filter((lead) => lead.status === "FAILED").length}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add Lead</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex gap-4">
            <Input
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Button type="submit" disabled={submitting}>
              {submitting ? "Adding..." : "Add Lead"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Leads</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell className="font-medium">{lead.name}</TableCell>
                  <TableCell>{lead.email}</TableCell>
                  <TableCell className="max-w-xs truncate">
                    {lead.location || "-"}
                  </TableCell>
                  <TableCell>
                    <Badge className={getStatusBadgeStyle(lead.status)}>
                      {lead.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatDate(lead.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end space-x-2">
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => handlePreviewEmail(lead)}
                    >
                      Preview
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      disabled={lead.status !== "NEW" || sendingId === lead.id}
                      onClick={() => handleSend(lead.id)}
                    >
                      {sendingId === lead.id 
                        ? "Sending..." 
                        : lead.status === "NEW" 
                          ? "Send" 
                          : lead.status === "SENT" 
                            ? "Sent" 
                            : "Failed"}
                    </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <EmailPreviewModal
        open={emailModalOpen}
        onOpenChange={setEmailModalOpen}
        lead={selectedLead}
        onSave={handleSaveEmailDraft}
      />
    </div>
  );
}
