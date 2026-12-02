// Built-in email wording. Admins can override any of these from
// Settings → Templates (CommunicationTemplate rows with isDefault = false);
// otherwise this text is used. Plain text only, using {{placeholders}}.

export interface DefaultEmail {
  key: string;
  subject: string;
  body: string;
}

export const PASSWORD_RESET_EMAIL: DefaultEmail = {
  key: 'auth.password-reset.email',
  subject: 'Reset your RCCG Carlisle password',
  body: `Hi {{firstName}},

We received a request to reset the password for your RCCG Carlisle account.

Use this link to choose a new password. It works once and expires in 30 minutes:
{{resetLink}}

If you didn't ask for this, you can ignore this email and your password will stay the same.

RCCG Carlisle Prayer Chapel`,
};

export const VISITOR_WELCOME_EMAIL: DefaultEmail = {
  key: 'visitor.welcome.email',
  subject: "You're welcome at RCCG Carlisle",
  body: `Hi {{firstName}},

Thank you for visiting RCCG Carlisle Prayer Chapel — we're so glad you're here.

Join our WhatsApp community to stay connected: {{whatsappLink}}

We meet every Sunday at Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE.

See you soon,
Pastor Samuel & Christabel Afeni`,
};

export const ACCOUNT_SETUP_EMAIL: DefaultEmail = {
  key: 'auth.account-setup.email',
  subject: 'Set up your RCCG Carlisle account',
  body: `Hi {{firstName}},

Welcome! To finish creating your RCCG Carlisle account, choose your password using this link. It works once and expires in 30 minutes:
{{setupLink}}

Once you're in, you can manage your details, give, request prayer and join training from your member portal.

If you didn't ask for this, you can ignore this email.

RCCG Carlisle Prayer Chapel`,
};

export const FAMILY_WELCOME_EMAIL: DefaultEmail = {
  key: 'family.welcome.email',
  subject: 'Welcome to RCCG Carlisle, your family gift code is inside',
  body: `Hi {{firstName}},

Thank you for registering with RCCG Carlisle Prayer Chapel. We're so glad you and your family are here.

Your family welcome gift code is: {{giftCode}}

Show this code to the Church protocol team on Sunday to collect your gift. There is one gift per household.

Join our WhatsApp community to stay connected: {{whatsappLink}}

We meet every Sunday at Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE: Solemn Service 10am, Celebration Service 11am.

See you soon,
Pastor Samuel & Pastor Christabel Afeni`,
};

export const PRAYER_ACKNOWLEDGE_EMAIL: DefaultEmail = {
  key: 'prayer.acknowledge.email',
  subject: 'We received your prayer request',
  body: `Hi {{firstName}},

Thank you for sharing your prayer request with us. Our prayer team is standing with you in prayer.

"The Lord is near to all who call on him." — Psalm 145:18

RCCG Carlisle Prayer Chapel`,
};

export const URGENT_PRAYER_ALERT_EMAIL: DefaultEmail = {
  key: 'prayer.urgent.alert.email',
  subject: 'Urgent prayer request received',
  body: `An urgent prayer request has just been submitted.

From: {{name}}
Email: {{email}}
Phone: {{phone}}
Category: {{category}}

Open the admin portal to read and respond: {{adminLink}}`,
};

export const DEFAULT_EMAILS: DefaultEmail[] = [
  PASSWORD_RESET_EMAIL,
  VISITOR_WELCOME_EMAIL,
  FAMILY_WELCOME_EMAIL,
  ACCOUNT_SETUP_EMAIL,
  PRAYER_ACKNOWLEDGE_EMAIL,
  URGENT_PRAYER_ALERT_EMAIL,
];
