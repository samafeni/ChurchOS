-- Checklists can count their times from the end of the service (closing down).
CREATE TYPE "QaAnchor" AS ENUM ('START', 'END');
ALTER TABLE "QaChecklist" ADD COLUMN "anchor" "QaAnchor" NOT NULL DEFAULT 'START';

-- Sanctuary department: sets up the hall before the service and closes it down after.
INSERT INTO "MinistryTeam" ("id", "parishId", "name", "kind", "description")
SELECT gen_random_uuid()::text, p."id", 'Sanctuary', 'DEPARTMENT', 'Sets up the sanctuary before each service and closes it down afterwards: chairs, cleaning, banners, toilets, windows, doors and lights.'
FROM "Parish" p
WHERE NOT EXISTS (SELECT 1 FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND trim(t."name") ILIKE 'Sanctuary%');

-- Sanctuary's before-service list takes over the QA facilities walk (QA now verifies it).
UPDATE "QaChecklist" SET "active" = false WHERE "name" = 'Facilities readiness walk';

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","anchor","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Sanctuary: before service',
    (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND trim(t."name") ILIKE 'Sanctuary%' ORDER BY t."createdAt" LIMIT 1),
    ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], true, 'START', 60, 20, NULL, 60, -2
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES
  ('Chairs arranged', 0),
  ('Sanctuary cleaned', 1),
  ('Banners and podium in place', 2),
  ('Toilets checked: clean and stocked', 3),
  ('Entrance and reception tidy', 4),
  ('Fire exits clear and unlocked', 5),
  ('Heating and lighting on', 6)
) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","anchor","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Sanctuary: after service',
    (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND trim(t."name") ILIKE 'Sanctuary%' ORDER BY t."createdAt" LIMIT 1),
    ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 'END', 15, -45, NULL, 60, 100
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES
  ('Chairs stacked in 10s', 0),
  ('Toilets checked and left clean', 1),
  ('Windows closed and locked', 2),
  ('Doors locked', 3),
  ('Reception area cleared', 4),
  ('Sanctuary clean (floor swept, bins emptied)', 5),
  ('Banners and podium put away', 6),
  ('Lost property collected', 7),
  ('Heating off', 8),
  ('Lights off', 9)
) AS v(label, ord);

-- The toilet checks during the service belong to Sanctuary too.
UPDATE "QaChecklist" SET "teamId" = (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = "QaChecklist"."parishId" AND trim(t."name") ILIKE 'Sanctuary%' ORDER BY t."createdAt" LIMIT 1)
WHERE "name" = 'Toilets during the service' AND "teamId" IS NULL;
