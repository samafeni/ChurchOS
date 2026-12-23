-- WhatsApp service reminders (opt-in) and ready-to-forward community posts.
ALTER TABLE "WaConversation" ADD COLUMN "remindersOptIn" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "CommunityPost" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommunityPost_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CommunityPost_createdAt_idx" ON "CommunityPost"("createdAt");

-- The WhatsApp community posts before Sunday and the midweek service,
-- editable in Admin > Communications > Templates.
INSERT INTO "CommunicationTemplate" ("id", "key", "channel", "subject", "body", "isDefault", "updatedAt") VALUES
  (gen_random_uuid()::text, 'reminder.sunday.community', 'WHATSAPP', NULL, '⛪ *See you tomorrow, church family!*

Join us for Sunday worship at RCCG Carlisle Prayer Chapel:
🕙 10:00am – Solemn Service
🕚 11:00am – Celebration Service
👧 Sunday School 11:00–11:30am
📍 Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE

Come expectant, and bring a friend! 🙏

What''s on: {{site}}/events', true, NOW()),
  (gen_random_uuid()::text, 'reminder.midweek.community', 'WHATSAPP', NULL, '📖 *Midweek Service tonight, 7:00pm* on Microsoft Teams

Join here: {{teamsLink}}

Bring your prayer points and expect a word from God. Everyone is welcome! 🙏', true, NOW())
ON CONFLICT ("key") DO NOTHING;
