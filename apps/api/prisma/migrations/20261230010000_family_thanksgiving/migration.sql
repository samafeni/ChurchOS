-- Family thanksgiving: Sundays chosen by families (January to March).
CREATE TABLE "FamilyThanksgiving" (
  "id" TEXT NOT NULL,
  "parishId" TEXT NOT NULL,
  "sunday" TEXT NOT NULL,
  "familyName" TEXT NOT NULL,
  "contactName" TEXT,
  "phone" TEXT,
  "email" TEXT,
  "personId" TEXT,
  "note" TEXT,
  "source" TEXT NOT NULL,
  "createdById" TEXT,
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FamilyThanksgiving_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FamilyThanksgiving_parishId_sunday_idx" ON "FamilyThanksgiving"("parishId", "sunday");
