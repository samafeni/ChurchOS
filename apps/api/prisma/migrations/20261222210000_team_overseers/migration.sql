CREATE TABLE "TeamOverseer" (
  "teamId" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "since" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamOverseer_pkey" PRIMARY KEY ("teamId", "personId")
);
CREATE INDEX "TeamOverseer_personId_idx" ON "TeamOverseer"("personId");
ALTER TABLE "TeamOverseer" ADD CONSTRAINT "TeamOverseer_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "MinistryTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeamOverseer" ADD CONSTRAINT "TeamOverseer_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "TeamActivity" (
  "id" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "actorId" TEXT,
  "summary" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamActivity_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TeamActivity_teamId_createdAt_idx" ON "TeamActivity"("teamId", "createdAt");
ALTER TABLE "TeamActivity" ADD CONSTRAINT "TeamActivity_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "MinistryTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;
