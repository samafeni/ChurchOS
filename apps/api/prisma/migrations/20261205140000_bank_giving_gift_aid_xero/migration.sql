-- Bank transfer giving with Gift Aid, HMRC claims, Xero.
ALTER TYPE "DonationCategory" ADD VALUE IF NOT EXISTS 'SEED_OF_FAITH';
ALTER TYPE "DonationCategory" ADD VALUE IF NOT EXISTS 'SPECIAL_GIVING';
ALTER TYPE "DonationCategory" ADD VALUE IF NOT EXISTS 'GOOD_WOMEN';
ALTER TYPE "DonationCategory" ADD VALUE IF NOT EXISTS 'GENERAL';
ALTER TYPE "DonationCategory" ADD VALUE IF NOT EXISTS 'WELFARE';

ALTER TABLE "GiftAidDeclaration"
  ADD COLUMN "title" TEXT,
  ADD COLUMN "firstName" TEXT,
  ADD COLUMN "lastName" TEXT,
  ADD COLUMN "houseNameNumber" TEXT,
  ADD COLUMN "coversFutureGifts" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "cancelledAt" TIMESTAMP(3);

ALTER TABLE "Donation"
  ADD COLUMN "giverName" TEXT,
  ADD COLUMN "giverEmail" TEXT,
  ADD COLUMN "giverPhone" TEXT,
  ADD COLUMN "giftDate" TIMESTAMP(3),
  ADD COLUMN "bankReference" TEXT,
  ADD COLUMN "ukResident" BOOLEAN,
  ADD COLUMN "giftAid" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "giftAidDeclarationId" TEXT,
  ADD COLUMN "confirmedAt" TIMESTAMP(3),
  ADD COLUMN "confirmedById" TEXT,
  ADD COLUMN "rejectedAt" TIMESTAMP(3),
  ADD COLUMN "giftAidClaimedAt" TIMESTAMP(3);
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_giftAidDeclarationId_fkey" FOREIGN KEY ("giftAidDeclarationId") REFERENCES "GiftAidDeclaration"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE UNIQUE INDEX "Donation_xeroReference_key" ON "Donation"("xeroReference");
CREATE INDEX "Donation_giftDate_idx" ON "Donation"("giftDate");

-- Gifts recorded before today (Stewardship, admin entries) count as confirmed.
UPDATE "Donation" SET "confirmedAt" = "createdAt", "giftDate" = COALESCE("giftDate", "createdAt") WHERE "confirmedAt" IS NULL;

CREATE TABLE "XeroConnection" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "tenantName" TEXT NOT NULL,
    "refreshTokenEnc" TEXT NOT NULL,
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSyncAt" TIMESTAMP(3),
    "lastSyncSummary" TEXT,
    CONSTRAINT "XeroConnection_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "XeroConnection_tenantId_key" ON "XeroConnection"("tenantId");
