-- Smart family registration: address parts on Person, match key and a
-- one-per-household welcome-gift code on Family. Additive and nullable.
ALTER TABLE "Person" ADD COLUMN "addressLine1" TEXT;
ALTER TABLE "Person" ADD COLUMN "postcode" TEXT;

ALTER TABLE "Family" ADD COLUMN "matchKey" TEXT;
ALTER TABLE "Family" ADD COLUMN "giftCode" TEXT;
ALTER TABLE "Family" ADD COLUMN "giftCollectedAt" TIMESTAMP(3);
ALTER TABLE "Family" ADD COLUMN "giftCollectedById" TEXT;

CREATE UNIQUE INDEX "Family_giftCode_key" ON "Family"("giftCode");
CREATE INDEX "Family_matchKey_idx" ON "Family"("matchKey");
