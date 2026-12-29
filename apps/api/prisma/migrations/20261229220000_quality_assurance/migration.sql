
CREATE TYPE "QaServiceKind" AS ENUM ('SUNDAY', 'MIDWEEK', 'EVENT');
CREATE TYPE "QaItemStatus" AS ENUM ('PASS', 'FAIL', 'NA');
CREATE TYPE "QaIssueStatus" AS ENUM ('OPEN', 'RESOLVED');

CREATE TABLE "QaOfficer" (
  "personId" TEXT NOT NULL,
  "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QaOfficer_pkey" PRIMARY KEY ("personId")
);

CREATE TABLE "QaChecklist" (
  "id" TEXT NOT NULL,
  "parishId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "teamId" TEXT,
  "appliesTo" "QaServiceKind"[] DEFAULT ARRAY['SUNDAY']::"QaServiceKind"[],
  "rated" BOOLEAN NOT NULL DEFAULT false,
  "opensMinutesBefore" INTEGER NOT NULL DEFAULT 60,
  "dueMinutesBefore" INTEGER NOT NULL DEFAULT 20,
  "repeatEveryMinutes" INTEGER,
  "callMinutesBefore" INTEGER NOT NULL DEFAULT 30,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QaChecklist_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "QaChecklist_parishId_idx" ON "QaChecklist"("parishId");

CREATE TABLE "QaChecklistItem" (
  "id" TEXT NOT NULL,
  "checklistId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "QaChecklistItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QaChecklistItem_checklistId_fkey" FOREIGN KEY ("checklistId") REFERENCES "QaChecklist"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "QaService" (
  "id" TEXT NOT NULL,
  "parishId" TEXT NOT NULL,
  "kind" "QaServiceKind" NOT NULL,
  "name" TEXT NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "eventId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QaService_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "QaService_parishId_kind_startsAt_key" ON "QaService"("parishId", "kind", "startsAt");
CREATE INDEX "QaService_startsAt_idx" ON "QaService"("startsAt");

CREATE TABLE "QaCheckRun" (
  "id" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "checklistId" TEXT NOT NULL,
  "round" INTEGER NOT NULL DEFAULT 0,
  "dueAt" TIMESTAMP(3) NOT NULL,
  "submittedById" TEXT NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notes" TEXT,
  "verifiedById" TEXT,
  "verifiedAt" TIMESTAMP(3),
  CONSTRAINT "QaCheckRun_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QaCheckRun_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "QaService"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "QaCheckRun_checklistId_fkey" FOREIGN KEY ("checklistId") REFERENCES "QaChecklist"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "QaCheckRun_serviceId_checklistId_round_key" ON "QaCheckRun"("serviceId", "checklistId", "round");

CREATE TABLE "QaCheckResult" (
  "id" TEXT NOT NULL,
  "runId" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "status" "QaItemStatus" NOT NULL,
  "rating" INTEGER,
  "note" TEXT,
  "qaFailed" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "QaCheckResult_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QaCheckResult_runId_fkey" FOREIGN KEY ("runId") REFERENCES "QaCheckRun"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "QaCheckResult_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "QaChecklistItem"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "QaCheckResult_runId_itemId_key" ON "QaCheckResult"("runId", "itemId");

CREATE TABLE "QaArrival" (
  "id" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "arrivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QaArrival_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QaArrival_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "QaService"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "QaArrival_serviceId_personId_key" ON "QaArrival"("serviceId", "personId");

CREATE TABLE "QaIssue" (
  "id" TEXT NOT NULL,
  "parishId" TEXT NOT NULL,
  "serviceId" TEXT,
  "checklistId" TEXT,
  "teamId" TEXT,
  "title" TEXT NOT NULL,
  "note" TEXT,
  "status" "QaIssueStatus" NOT NULL DEFAULT 'OPEN',
  "raisedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedById" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "resolution" TEXT,
  CONSTRAINT "QaIssue_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QaIssue_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "QaService"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "QaIssue_parishId_status_idx" ON "QaIssue"("parishId", "status");

-- QA officers to start with: Samuel Ejeh and Brother Titus.
INSERT INTO "QaOfficer" ("personId")
SELECT "id" FROM "Person" WHERE lower("email") = 'samuel.ejeh@rccgcarlisle.org'
ON CONFLICT DO NOTHING;
INSERT INTO "QaOfficer" ("personId")
SELECT "id" FROM "Person" WHERE lower(trim("firstName")) = 'titus'
  AND (SELECT count(*) FROM "Person" WHERE lower(trim("firstName")) = 'titus') = 1
ON CONFLICT DO NOTHING;

-- Starter checklists (QA officers can edit, add and remove items).

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Facilities readiness walk', NULL, ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], true, 60, 20, NULL, 45, 0
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Auditorium clean, chairs set out', 0), ('Toilets clean and stocked (soap, paper, towels)', 1), ('Entrance, corridors and car park safe and clear', 2), ('Children''s room clean and safe', 3), ('Fire exits clear and unlocked', 4), ('Heating and lighting on, room comfortable', 5), ('Bins emptied', 6)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Toilets during the service', NULL, ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], true, 0, -15, 45, 45, 1
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Gents toilet clean and stocked', 0), ('Ladies toilet clean and stocked', 1), ('Baby change clean', 2)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Media and sound', NULL, ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 60, 20, NULL, 45, 2
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Microphones tested (pulpit, worship, handheld)', 0), ('Sound desk levels set, no feedback', 1), ('Projector on, slides ready (songs, scripture, notices)', 2), ('Livestream tested and scheduled', 3), ('Recording ready', 4)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Ushers', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Ushers%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 60, 20, NULL, 30, 3
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Ushers in place at the door and aisles', 0), ('Seating arranged, reserved seats marked', 1), ('Offering baskets and card machine ready', 2), ('Visitor cards and pens ready', 3), ('Team briefed on the order of service', 4)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Protocol', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Protocol%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 60, 20, NULL, 30, 4
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Minister''s seat, water and Bible ready', 0), ('Front row reserved for ministers and guests', 1), ('Guest minister met and hosted', 2)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Special greeters', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Special greeters%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 60, 20, NULL, 30, 5
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Greeters at the entrance', 0), ('I''m New QR cards visible', 1), ('Welcome packs ready', 2)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Praise Team', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Praise Team%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 60, 20, NULL, 45, 6
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Sound check done', 0), ('Instruments set up and tuned', 1), ('Song list agreed and sent to media', 2), ('Lyrics checked on screen', 3), ('Team dressed and ready 10 minutes before', 4)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Hospitality', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Hospitality%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 60, 20, NULL, 30, 7
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Refreshment area set up', 0), ('Tea, coffee and water ready for after service', 1), ('Surfaces clean, allergens labelled', 2)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Junior Church', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Junior Church%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY']::"QaServiceKind"[], false, 60, 20, NULL, 30, 8
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Children''s room set up', 0), ('Sign-in register ready', 1), ('At least two DBS-checked adults present', 2), ('Lesson materials ready', 3), ('First aid kit available', 4)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Sunday School', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Sunday School%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY']::"QaServiceKind"[], false, 60, 20, NULL, 30, 9
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Teachers present', 0), ('Lesson materials ready', 1), ('Room arranged', 2)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Pre-service prayer', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Prayer%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 60, 20, NULL, 45, 10
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Pre-service prayer held', 0), ('Prayer points for the service shared', 1)) AS v(label, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Midweek on Teams', NULL, ARRAY['MIDWEEK']::"QaServiceKind"[], false, 60, 15, NULL, 15, 11
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.ord FROM c CROSS JOIN (VALUES ('Teams link shared with the church', 0), ('Host and co-host joined 10 minutes early', 1), ('Slides and scripture ready to share', 2), ('Sound tested (no echo)', 3)) AS v(label, ord);
