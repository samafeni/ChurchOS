-- Automatic follow-up: new members' growth path, prayer check-ins and
-- testimony invitations; text messages as a channel.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'FOLLOW_UP';

ALTER TABLE "PrayerRequest"
  ADD COLUMN "updateToken" TEXT,
  ADD COLUMN "lastCheckInAt" TIMESTAMP(3),
  ADD COLUMN "checkInCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "requesterUpdate" TEXT,
  ADD COLUMN "requesterUpdatedAt" TIMESTAMP(3),
  ADD COLUMN "testimonyPromptCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastTestimonyPromptAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "PrayerRequest_updateToken_key" ON "PrayerRequest"("updateToken");

ALTER TABLE "ParishSettings" ADD COLUMN "followUpEnabled" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "FollowUpLog" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FollowUpLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FollowUpLog_personId_key_key" ON "FollowUpLog"("personId", "key");
CREATE INDEX "FollowUpLog_sentAt_idx" ON "FollowUpLog"("sentAt");
ALTER TABLE "FollowUpLog" ADD CONSTRAINT "FollowUpLog_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing prayer requests from now on are checked in on a month after today,
-- not all at once on the first run.
UPDATE "PrayerRequest" SET "lastCheckInAt" = NOW() WHERE "status" IN ('RECEIVED', 'PRAYING');
UPDATE "PrayerRequest" SET "lastTestimonyPromptAt" = NOW(), "testimonyPromptCount" = 1 WHERE "status" = 'ANSWERED';
