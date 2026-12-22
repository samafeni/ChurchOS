CREATE TYPE "GroupKind" AS ENUM ('DEPARTMENT', 'FELLOWSHIP');
CREATE TYPE "FellowshipRule" AS ENUM ('MEN', 'WOMEN', 'YOUTH');

ALTER TABLE "MinistryTeam" ADD COLUMN "kind" "GroupKind" NOT NULL DEFAULT 'DEPARTMENT',
  ADD COLUMN "autoRule" "FellowshipRule",
  ADD COLUMN "description" TEXT;

CREATE TABLE "TeamUnit" (
  "id" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamUnit_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TeamUnit_teamId_name_key" ON "TeamUnit"("teamId", "name");
ALTER TABLE "TeamUnit" ADD CONSTRAINT "TeamUnit_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "MinistryTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "TeamExclusion" (
  "teamId" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamExclusion_pkey" PRIMARY KEY ("teamId", "personId")
);
ALTER TABLE "TeamExclusion" ADD CONSTRAINT "TeamExclusion_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "MinistryTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "UnitAttendance" (
  "id" TEXT NOT NULL,
  "unitId" TEXT NOT NULL,
  "date" DATE NOT NULL,
  "presentIds" TEXT[],
  "memberCount" INTEGER NOT NULL,
  "takenById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UnitAttendance_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "UnitAttendance_unitId_date_key" ON "UnitAttendance"("unitId", "date");
ALTER TABLE "UnitAttendance" ADD CONSTRAINT "UnitAttendance_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "TeamUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TeamMembership" ADD COLUMN "unitId" TEXT,
  ADD COLUMN "isUnitLeader" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "autoPlaced" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TeamMembership" ADD CONSTRAINT "TeamMembership_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "TeamUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- The three RCCG fellowships, once per parish. Members are placed by the
-- daily job (and the "Update now" button) from gender and date of birth.
INSERT INTO "MinistryTeam" ("id", "parishId", "name", "kind", "autoRule", "description")
SELECT gen_random_uuid()::text, p."id", f.name, 'FELLOWSHIP', f.rule::"FellowshipRule", f.descr
FROM "Parish" p
CROSS JOIN (VALUES
  ('Redeemer Men''s Fellowship', 'MEN', 'Men aged 18 and over.'),
  ('Good Women Fellowship', 'WOMEN', 'Women aged 18 and over.'),
  ('Youth Fellowship', 'YOUTH', 'Young people aged 13 to 25.')
) AS f(name, rule, descr)
WHERE NOT EXISTS (SELECT 1 FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."autoRule" = f.rule::"FellowshipRule");
