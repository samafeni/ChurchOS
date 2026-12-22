-- Testimonies: share live in church, write it, or record a video.
ALTER TYPE "TestimonyType" ADD VALUE IF NOT EXISTS 'LIVE';

ALTER TABLE "Testimony"
  ADD COLUMN "submitterName" TEXT,
  ADD COLUMN "submitterEmail" TEXT,
  ADD COLUMN "submitterPhone" TEXT,
  ADD COLUMN "liveSunday" DATE,
  ADD COLUMN "videoBlobName" TEXT,
  ADD COLUMN "videoMimeType" TEXT,
  ADD COLUMN "isUnder18" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "guardianConsent" BOOLEAN NOT NULL DEFAULT false;
