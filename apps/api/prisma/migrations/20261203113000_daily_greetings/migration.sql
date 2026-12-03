-- Daily jobs (birthday / wedding anniversary greetings, weekly services)
-- run once per UK day; this table makes sure of it even with several
-- API copies running.
CREATE TABLE "DailyJobRun" (
  "id" TEXT NOT NULL,
  "job" TEXT NOT NULL,
  "runDate" TEXT NOT NULL,
  "summary" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DailyJobRun_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DailyJobRun_job_runDate_key" ON "DailyJobRun"("job", "runDate");

-- Greeting wording, editable in Admin > Communications > Templates.
INSERT INTO "CommunicationTemplate" ("id", "key", "channel", "subject", "body", "isDefault", "updatedAt") VALUES
  (gen_random_uuid()::text, 'greeting.birthday.email', 'EMAIL', 'Happy birthday, {{firstName}}!', 'Dear {{firstName}},

Happy birthday from all of us at RCCG Carlisle Prayer Chapel!

"The Lord bless you and keep you; the Lord make his face shine on you and be gracious to you." (Numbers 6:24-25)

We thank God for your life and pray this new year brings you joy, good health and His favour in everything you do.

With love,
Pastor Samuel & Pastor Christabel Afeni
and your church family', true, NOW()),
  (gen_random_uuid()::text, 'greeting.wedding-anniversary.email', 'EMAIL', 'Happy wedding anniversary, {{firstName}}!', 'Dear {{firstName}},

Happy wedding anniversary from all of us at RCCG Carlisle Prayer Chapel!

"Therefore what God has joined together, let no one separate." (Mark 10:9)

We thank God for your marriage and pray He continues to fill your home with love, peace and joy.

With love,
Pastor Samuel & Pastor Christabel Afeni
and your church family', true, NOW()),
  (gen_random_uuid()::text, 'greeting.pastors-digest.email', 'EMAIL', 'Today''s birthdays and anniversaries ({{date}})', 'Good morning,

Celebrating today, {{date}}:

{{list}}

Each person on this list has been sent the church greeting by email and in their portal, unless they turned greetings off. A personal call or message goes a long way.

RCCG Carlisle Prayer Chapel', true, NOW())
ON CONFLICT ("key") DO NOTHING;
