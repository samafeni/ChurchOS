-- Order of service: who takes each part, headings, named special events.
ALTER TABLE "QaService" ADD COLUMN "coordinatorPersonId" TEXT;
ALTER TABLE "QaService" ADD COLUMN "coordinatorName" TEXT;
ALTER TABLE "QaService" ADD COLUMN "orderTemplateId" TEXT;
ALTER TABLE "QaService" ADD COLUMN "orderSentAt" TIMESTAMP(3);
ALTER TABLE "QaService" ADD COLUMN "manual" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "QaProgrammeItem" ADD COLUMN "templateId" TEXT;
ALTER TABLE "QaProgrammeItem" ADD COLUMN "section" TEXT;
ALTER TABLE "QaProgrammeItem" ADD COLUMN "roleLabel" TEXT;
ALTER TABLE "QaProgrammeItem" ADD COLUMN "leaderName" TEXT;
ALTER TABLE "QaProgrammeItem" ADD COLUMN "leaderPersonId" TEXT;
ALTER TABLE "QaProgrammeItem" ADD COLUMN "leaderTeamId" TEXT;
CREATE INDEX "QaProgrammeItem_templateId_idx" ON "QaProgrammeItem"("templateId");

ALTER TABLE "QaSegment" ADD COLUMN "section" TEXT;
ALTER TABLE "QaSegment" ADD COLUMN "roleLabel" TEXT;
ALTER TABLE "QaSegment" ADD COLUMN "leaderName" TEXT;
ALTER TABLE "QaSegment" ADD COLUMN "leaderPersonId" TEXT;
ALTER TABLE "QaSegment" ADD COLUMN "leaderTeamId" TEXT;

CREATE TABLE "QaProgrammeTemplate" (
    "id" TEXT NOT NULL,
    "parishId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QaProgrammeTemplate_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "QaProgrammeTemplate_parishId_idx" ON "QaProgrammeTemplate"("parishId");
