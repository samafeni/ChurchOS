-- Fellowship placement rules (editable), head titles, positions,
-- appointment approvals and online meetings.
ALTER TABLE "MinistryTeam"
  ADD COLUMN "ruleGender" "Gender",
  ADD COLUMN "ruleMarital" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "ruleMinAge" INTEGER,
  ADD COLUMN "ruleMaxAge" INTEGER,
  ADD COLUMN "headTitle" TEXT,
  ADD COLUMN "meetingLink" TEXT;

-- Pastor-in-charge rules (22/12/2026): married men; married women; ages 13-25.
-- Widowed, divorced and separated adults go with the married fellowships.
UPDATE "MinistryTeam" SET "ruleGender" = 'MALE', "ruleMarital" = ARRAY['MARRIED','WIDOWED','DIVORCED','SEPARATED'], "headTitle" = 'President' WHERE "autoRule" = 'MEN';
UPDATE "MinistryTeam" SET "ruleGender" = 'FEMALE', "ruleMarital" = ARRAY['MARRIED','WIDOWED','DIVORCED','SEPARATED'], "headTitle" = 'Leader' WHERE "autoRule" = 'WOMEN';
UPDATE "MinistryTeam" SET "ruleMinAge" = 13, "ruleMaxAge" = 25, "description" = 'Young people aged 13 to 25.' WHERE "autoRule" = 'YOUTH';
UPDATE "MinistryTeam" SET "description" = 'Married men.' WHERE "autoRule" = 'MEN' AND "description" = 'Men aged 18 and over.';
UPDATE "MinistryTeam" SET "description" = 'Married women.' WHERE "autoRule" = 'WOMEN' AND "description" = 'Women aged 18 and over.';

CREATE TABLE "TeamPosition" (
  "id" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamPosition_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TeamPosition_teamId_name_key" ON "TeamPosition"("teamId", "name");
ALTER TABLE "TeamPosition" ADD CONSTRAINT "TeamPosition_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "MinistryTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "TeamPositionHolder" (
  "positionId" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "since" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamPositionHolder_pkey" PRIMARY KEY ("positionId", "personId")
);
ALTER TABLE "TeamPositionHolder" ADD CONSTRAINT "TeamPositionHolder_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "TeamPosition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "TeamAppointmentKind" AS ENUM ('HOD', 'UNIT_LEADER');
CREATE TYPE "TeamRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'DECLINED');
CREATE TABLE "TeamAppointmentRequest" (
  "id" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "kind" "TeamAppointmentKind" NOT NULL,
  "personId" TEXT NOT NULL,
  "unitId" TEXT,
  "requestedById" TEXT NOT NULL,
  "status" "TeamRequestStatus" NOT NULL DEFAULT 'PENDING',
  "decidedById" TEXT,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamAppointmentRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TeamAppointmentRequest_teamId_status_idx" ON "TeamAppointmentRequest"("teamId", "status");
ALTER TABLE "TeamAppointmentRequest" ADD CONSTRAINT "TeamAppointmentRequest_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "MinistryTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "TeamMeeting" (
  "id" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "unitId" TEXT,
  "title" TEXT NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "link" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamMeeting_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TeamMeeting_link_startsAt_idx" ON "TeamMeeting"("link", "startsAt");
ALTER TABLE "TeamMeeting" ADD CONSTRAINT "TeamMeeting_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "MinistryTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;
