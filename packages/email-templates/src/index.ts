// Source-controlled starting point for templates whose defaults are seeded
// into CommunicationTemplate (see apps/api/prisma/seed.ts). Admins can edit
// the DB copy afterward from Settings → Email/SMS Templates — these files
// are the fallback if a template is ever reset to default, not the live copy.

export interface EmailTemplate {
  key: string;
  subject: string;
  body: string;
}

export const visitorWelcomeEmail: EmailTemplate = {
  key: 'visitor.welcome.email',
  subject: "You're welcome at RCCG Carlisle Prayer Chapel",
  body: `Hi {{firstName}},

Thank you for visiting RCCG Carlisle Prayer Chapel — we're so glad you're here.

Join our WhatsApp community: {{whatsappLink}}

See you soon,
Pastor Samuel & Christabel Afeni`,
};

export const templates: EmailTemplate[] = [visitorWelcomeEmail];
