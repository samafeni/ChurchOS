export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3003', 10),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3002',

  database: {
    url: process.env.DATABASE_URL,
  },

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
  },

  // Email via Microsoft 365 (Graph sendMail, app-only). The sender mailbox
  // must be one the app registration is allowed to send as.
  graph: {
    tenantId: process.env.GRAPH_TENANT_ID,
    clientId: process.env.GRAPH_CLIENT_ID,
    clientSecret: process.env.GRAPH_CLIENT_SECRET,
    sender: process.env.MAIL_FROM,
  },

  // Who receives urgent prayer alerts.
  pastoralAlertEmail: process.env.PASTORAL_ALERT_EMAIL,
  // Comma-separated; defaults to the lead pastors.
  pastorsDigestEmails: process.env.PASTORS_DIGEST_EMAILS,
  // Comma-separated; who gets server alerts. Defaults to the Super Admins.
  alertEmails: process.env.ALERT_EMAILS,

  // The church's Teams meeting link for group meetings (a built-in default is used if unset).
  churchTeamsLink: process.env.CHURCH_TEAMS_LINK,
  // Mailbox that organises the midweek Teams meeting (its attendance report
  // is read after each meeting). Defaults to the mail sender.
  teamsOrganizer: process.env.TEAMS_MEETING_ORGANIZER,

  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    phoneNumber: process.env.TWILIO_PHONE_NUMBER,
    // Sender name for one-way texts, e.g. RCCGCPC (up to 11 letters/numbers).
    // People can't reply to it. Used for texts when set; needs no number.
    senderId: process.env.TWILIO_SENDER_ID,
    // The WhatsApp sender, e.g. whatsapp:+447000000000 (or the sandbox
    // whatsapp:+14155238886 while testing).
    whatsappFrom: process.env.TWILIO_WHATSAPP_FROM,
    // Meta-approved WhatsApp greeting templates (Twilio Content SIDs, HX…).
    waBirthdaySid: process.env.TWILIO_WA_BIRTHDAY_SID,
    waAnniversarySid: process.env.TWILIO_WA_ANNIVERSARY_SID,
    // Service reminders to people who asked for them (first name in {{1}};
    // the midweek one has the Teams link in {{2}}).
    waSundaySid: process.env.TWILIO_WA_SUNDAY_SID,
    waMidweekSid: process.env.TWILIO_WA_MIDWEEK_SID,
    // To the community admins: {{1}} first name, {{2}} what it is, {{3}} the
    // link that opens the ready-made post in WhatsApp.
    waCommunityPostSid: process.env.TWILIO_WA_COMMUNITY_POST_SID,
    // Broadcasts from Communications: "Hello {{1}}, here is a message from … {{2}} …".
    waAnnouncementSid: process.env.TWILIO_WA_ANNOUNCEMENT_SID,
    // Family thanksgiving confirmation/reminders: {{1}} first name, {{2}} message, {{3}} invitation link.
    waThanksgivingSid: process.env.TWILIO_WA_THANKSGIVING_SID,
    // Only if Twilio calls a different address than <FRONTEND_URL>/api/assistant/whatsapp.
    webhookUrl: process.env.TWILIO_WEBHOOK_URL,
  },

  // The Pastor's Assistant (WhatsApp) thinks with Claude.
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-5-5',
  },

  bunny: {
    apiKey: process.env.BUNNY_STREAM_API_KEY,
    libraryId: process.env.BUNNY_STREAM_LIBRARY_ID,
  },

  r2: {
    accountId: process.env.R2_ACCOUNT_ID,
    accessKey: process.env.R2_ACCESS_KEY,
    secretKey: process.env.R2_SECRET_KEY,
    bucketName: process.env.R2_BUCKET_NAME,
  },

  stewardship: {
    webhookSecret: process.env.STEWARDSHIP_WEBHOOK_SECRET,
  },

  n8n: {
    baseUrl: process.env.N8N_BASE_URL ?? 'http://localhost:5678',
    apiKey: process.env.N8N_API_KEY,
  },

  redis: {
    host: process.env.REDIS_HOST ?? 'redis',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },

  whatsappCommunityLink: process.env.WHATSAPP_COMMUNITY_LINK,
  // Who gets the ready-to-forward WhatsApp community posts, e.g.
  // "Samuel:+447700900001,Pastor Sam:+447700900002".
  whatsappCommunityAdmins: process.env.WHATSAPP_COMMUNITY_ADMINS,

  // Deferred integrations (ADR-005) — present in config, unused until each
  // ParishSettings feature flag is flipped on.
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  },
  facebook: {
    appId: process.env.FACEBOOK_APP_ID,
    appSecret: process.env.FACEBOOK_APP_SECRET,
    pageAccessToken: process.env.FACEBOOK_PAGE_ACCESS_TOKEN,
    instagramAccessToken: process.env.INSTAGRAM_ACCESS_TOKEN,
  },
  xero: {
    clientId: process.env.XERO_CLIENT_ID,
    clientSecret: process.env.XERO_CLIENT_SECRET,
  },
});
