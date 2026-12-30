-- Family thanksgiving: link a booking to the registered household.
ALTER TABLE "FamilyThanksgiving" ADD COLUMN "familyId" TEXT;
CREATE INDEX "FamilyThanksgiving_familyId_idx" ON "FamilyThanksgiving"("familyId");
