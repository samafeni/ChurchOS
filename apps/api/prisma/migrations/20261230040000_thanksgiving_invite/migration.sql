-- Family thanksgiving: a shareable invitation link per booking.
ALTER TABLE "FamilyThanksgiving" ADD COLUMN "inviteCode" TEXT;
CREATE UNIQUE INDEX "FamilyThanksgiving_inviteCode_key" ON "FamilyThanksgiving"("inviteCode");
