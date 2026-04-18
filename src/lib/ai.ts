interface Lead {
  name: string;
  rating?: number;
  analysis?: {
    hasWebsite: boolean;
    isSocialOnly: boolean;
  };
}

interface EmailDraft {
  subject: string;
  body: string;
}

export function generateEmailDraft(lead: Lead): EmailDraft {
  const { name, rating } = lead;
  
  return {
    subject: `Quick idea for ${name}`,
    body: `Hi ${name}, I noticed your business has a strong rating (${rating}). I believe there are opportunities to improve your online presence...`
  };
}
