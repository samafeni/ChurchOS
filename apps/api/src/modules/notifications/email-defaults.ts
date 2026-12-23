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
  subject: 'Reset your RCCG Carlisle Prayer Chapel password',
  body: `Hi {{firstName}},

We received a request to reset the password for your RCCG Carlisle Prayer Chapel account.

Use this link to choose a new password. It works once and expires in 30 minutes:
{{resetLink}}

If you didn't ask for this, you can ignore this email and your password will stay the same.

RCCG Carlisle Prayer Chapel`,
};

export const VISITOR_WELCOME_EMAIL: DefaultEmail = {
  key: 'visitor.welcome.email',
  subject: "You're welcome at RCCG Carlisle Prayer Chapel",
  body: `Hi {{firstName}},

Thank you for visiting RCCG Carlisle Prayer Chapel — we're so glad you're here.

Join our WhatsApp community to stay connected: {{whatsappLink}}

Would you like to give? All giving (tithes, offerings and projects) goes through Stewardship. Here's how to set it up: {{givingLink}}

We meet every Sunday at Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE.

See you soon,
Pastor Samuel & Christabel Afeni`,
};

export const ACCOUNT_SETUP_EMAIL: DefaultEmail = {
  key: 'auth.account-setup.email',
  subject: 'Set up your RCCG Carlisle Prayer Chapel account',
  body: `Hi {{firstName}},

Welcome! To finish creating your RCCG Carlisle Prayer Chapel account, choose your password using this link. It works once and expires in 30 minutes:
{{setupLink}}

Once you're in, you can manage your details, give, request prayer and join training from your member portal.

If you didn't ask for this, you can ignore this email.

RCCG Carlisle Prayer Chapel`,
};

export const FAMILY_WELCOME_EMAIL: DefaultEmail = {
  key: 'family.welcome.email',
  subject: 'Welcome to RCCG Carlisle Prayer Chapel, your family gift code is inside',
  body: `Hi {{firstName}},

Thank you for registering with RCCG Carlisle Prayer Chapel. We're so glad you and your family are here.

Your family welcome gift code is: {{giftCode}}

Show this code to the Church protocol team on Sunday to collect your gift. There is one gift per household.

Join our WhatsApp community to stay connected: {{whatsappLink}}

Would you like to give? All giving (tithes, offerings and projects) goes through Stewardship. Here's how to set it up: {{givingLink}}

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

export const BIRTHDAY_GREETING_EMAIL: DefaultEmail = {
  key: 'greeting.birthday.email',
  subject: 'Happy birthday, {{firstName}}!',
  body: `Dear {{firstName}},

Happy birthday from all of us at RCCG Carlisle Prayer Chapel!

"The Lord bless you and keep you; the Lord make his face shine on you and be gracious to you." (Numbers 6:24-25)

We thank God for your life and pray this new year brings you joy, good health and His favour in everything you do.

With love,
Pastor Samuel & Pastor Christabel Afeni
and your church family`,
};

export const ANNIVERSARY_GREETING_EMAIL: DefaultEmail = {
  key: 'greeting.wedding-anniversary.email',
  subject: 'Happy wedding anniversary, {{firstName}}!',
  body: `Dear {{firstName}},

Happy wedding anniversary from all of us at RCCG Carlisle Prayer Chapel!

"Therefore what God has joined together, let no one separate." (Mark 10:9)

We thank God for your marriage and pray He continues to fill your home with love, peace and joy.

With love,
Pastor Samuel & Pastor Christabel Afeni
and your church family`,
};

// ---- Birthday and wedding anniversary: text, WhatsApp, church family ----
// All editable in Admin › Communications › Templates.

export const BIRTHDAY_GREETING_SMS: DefaultEmail = {
  key: 'greeting.birthday.sms',
  subject: '',
  body: 'Happy birthday, {{firstName}}! We thank God for your life. May this new year bring you joy, good health and His favour. (Numbers 6:24-25) With love, Pastors Samuel & Christabel and your RCCG Carlisle Prayer Chapel family',
};

export const ANNIVERSARY_GREETING_SMS: DefaultEmail = {
  key: 'greeting.wedding-anniversary.sms',
  subject: '',
  body: 'Happy wedding anniversary, {{firstName}}! We thank God for your marriage and pray He fills your home with love, peace and joy. (Mark 10:9) With love, Pastors Samuel & Christabel and your RCCG Carlisle Prayer Chapel family',
};

// Sent once the church's WhatsApp number and its Meta-approved greeting
// templates are live. Changing this wording later means asking Meta to
// approve the new version.
export const BIRTHDAY_GREETING_WHATSAPP: DefaultEmail = {
  key: 'greeting.birthday.whatsapp',
  subject: '',
  body: `🎉 *Happy birthday, {{firstName}}!* 🎂

All of us at RCCG Carlisle Prayer Chapel thank God for your life.

_"The Lord bless you and keep you; the Lord make his face shine on you and be gracious to you."_ (Numbers 6:24-25)

May this new year bring you joy, good health and His favour in everything you do.

With love,
Pastor Samuel & Pastor Christabel Afeni
and your church family 🙏`,
};

export const ANNIVERSARY_GREETING_WHATSAPP: DefaultEmail = {
  key: 'greeting.wedding-anniversary.whatsapp',
  subject: '',
  body: `💍 *Happy wedding anniversary, {{firstName}}!* 🎉

All of us at RCCG Carlisle Prayer Chapel thank God for your marriage.

_"Therefore what God has joined together, let no one separate."_ (Mark 10:9)

May He continue to fill your home with love, peace and joy.

With love,
Pastor Samuel & Pastor Christabel Afeni
and your church family 🙏`,
};

// To everyone registered (not the celebrants), listing only celebrants who
// let the church family know.
export const CHURCH_FAMILY_CELEBRATION_EMAIL: DefaultEmail = {
  key: 'greeting.church-family.email',
  subject: "Let's celebrate together today ({{date}})",
  body: `Dear {{firstName}},

Today we celebrate members of our church family:

{{list}}

Please take a moment to reach out to them today with a call, a message or a word of encouragement, and greet them warmly on Sunday.

"Rejoice with them that do rejoice." (Romans 12:15)

With love,
Pastor Samuel & Pastor Christabel Afeni
RCCG Carlisle Prayer Chapel

You can choose which messages you get: {{settingsLink}}`,
};

// Ready to post in the church WhatsApp community (sent to the pastors with
// a one-tap share link; WhatsApp doesn't let a business number post there).
export const COMMUNITY_CELEBRATION_WHATSAPP: DefaultEmail = {
  key: 'greeting.community.whatsapp',
  subject: '',
  body: `🎉 *Celebrating today, {{date}}* 🎉

{{list}}

Church family, please join us in celebrating them! Send a message, give them a call or greet them warmly on Sunday. 🙏

_"Rejoice with them that do rejoice."_ (Romans 12:15)

Pastor Samuel & Pastor Christabel Afeni`,
};

// Ready-to-forward posts for the church WhatsApp community (the admins get a
// link each time that opens WhatsApp with the post filled in).
export const COMMUNITY_SUNDAY_WHATSAPP: DefaultEmail = {
  key: 'reminder.sunday.community',
  subject: '',
  body: `⛪ *See you tomorrow, church family!*

Join us for Sunday worship at RCCG Carlisle Prayer Chapel:
🕙 10:00am – Solemn Service
🕚 11:00am – Celebration Service
👧 Sunday School 11:00–11:30am
📍 Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE

Come expectant, and bring a friend! 🙏

What's on: {{site}}/events`,
};

export const COMMUNITY_MIDWEEK_WHATSAPP: DefaultEmail = {
  key: 'reminder.midweek.community',
  subject: '',
  body: `📖 *Midweek Service tonight, 7:00pm* on Microsoft Teams

Join here: {{teamsLink}}

Bring your prayer points and expect a word from God. Everyone is welcome! 🙏`,
};

export const PASTORS_DIGEST_EMAIL: DefaultEmail = {
  key: 'greeting.pastors-digest.email',
  subject: "Today's birthdays and anniversaries ({{date}})",
  body: `Good morning,

Celebrating today, {{date}}:

{{list}}

Each person on this list has been sent the church greeting by email, text and in their portal, unless they turned greetings off. A personal call or message goes a long way.

{{community}}

RCCG Carlisle Prayer Chapel`,
};

export const EMAIL_CHANGE_CONFIRM_EMAIL: DefaultEmail = {
  key: 'auth.email-change.confirm',
  subject: 'Confirm your new email for RCCG Carlisle Prayer Chapel',
  body: `Hi {{firstName}},

You asked to use this email address for your RCCG Carlisle Prayer Chapel account. Confirm it with this link (it works for 24 hours):
{{confirmLink}}

After that, sign in with this new address.

If you didn't ask for this, you can ignore this email.

RCCG Carlisle Prayer Chapel`,
};

export const EMAIL_CHANGED_NOTICE_EMAIL: DefaultEmail = {
  key: 'auth.email-change.notice',
  subject: 'Your RCCG Carlisle Prayer Chapel email address was changed',
  body: `Hi {{firstName}},

The email address for your RCCG Carlisle Prayer Chapel account was changed to {{newEmail}}. From now on, sign in with that address.

If you didn't do this, please contact the church office straight away: hello@rccgcarlisle.org

RCCG Carlisle Prayer Chapel`,
};

export const PARTNER_ADDED_EMAIL: DefaultEmail = {
  key: 'household.partner-added',
  subject: '{{inviterName}} added you to your household at RCCG Carlisle Prayer Chapel',
  body: `Hi {{firstName}},

{{inviterName}} has added you as their partner on your household record at RCCG Carlisle Prayer Chapel, so the church can greet you both and keep in touch.

To see your household, give, request prayer and join training, set up your own account here:
{{setupLink}}
Choose "I already attend", enter this email address, and we'll send you a link to pick a password.

If this isn't right, reply to this email or contact hello@rccgcarlisle.org and we'll remove your details.

RCCG Carlisle Prayer Chapel`,
};

export const PARTNER_INVITE_EMAIL: DefaultEmail = {
  key: 'household.partner-invite',
  subject: '{{inviterName}} would like to link your households',
  body: `Hi {{firstName}},

{{inviterName}} would like to add you as their partner in one household at RCCG Carlisle Prayer Chapel. This keeps your family details together, and the church can greet you both.

To agree, use this link (it works for 14 days):
{{joinLink}}

If you don't want this, simply ignore this email and nothing will change.

RCCG Carlisle Prayer Chapel`,
};

export const HOUSEHOLD_PENDING_EMAIL: DefaultEmail = {
  key: 'family.welcome.pending',
  subject: 'Welcome to RCCG Carlisle Prayer Chapel',
  body: `Hi {{firstName}},

Thank you for registering with RCCG Carlisle Prayer Chapel. We're so glad you're here.

You told us {{householdSize}} people live in your household. Once everyone is added, we'll send your family welcome gift code to collect on Sunday. To add the rest, set up your account and open My Profile:
{{loginLink}}

We meet every Sunday at Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE: Solemn Service 10am, Celebration Service 11am.

See you soon,
Pastor Samuel & Pastor Christabel Afeni`,
};
