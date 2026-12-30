-- Checklist questions (Yes/No) alongside Done / Not done items.
CREATE TYPE "QaItemKind" AS ENUM ('CHECK', 'YESNO');
ALTER TABLE "QaChecklistItem" ADD COLUMN "kind" "QaItemKind" NOT NULL DEFAULT 'CHECK';
ALTER TABLE "QaChecklistItem" ADD COLUMN "flagOn" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "QaChecklistItem" ADD COLUMN "urgent" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "QaCheckResult" ADD COLUMN "answer" BOOLEAN;

-- Ushers' service report, filled in during and after the service.
WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","anchor","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Ushers: service report',
    (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Ushers%' ORDER BY t."createdAt" LIMIT 1),
    ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 'END', 120, -30, NULL, 30, 101
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","kind","flagOn","urgent","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.kind::"QaItemKind", v.flag, v.urgent, v.ord FROM c CROSS JOIN (VALUES
  ('Ushers present at the first service', 'CHECK', true, false, 0),
  ('First service attendance taken and entered on the Attendance page', 'CHECK', true, false, 1),
  ('Second service attendance taken and entered', 'CHECK', true, false, 2),
  ('Offering taken and recorded', 'CHECK', true, false, 3),
  ('First timers welcomed and their details taken (I''m New form)', 'CHECK', true, false, 4),
  ('Any lost or found items to report?', 'YESNO', true, false, 5),
  ('Any feedback from members?', 'YESNO', true, false, 6),
  ('Did anyone show signs of being unwell or vulnerable (e.g. feeling dizzy)?', 'YESNO', true, true, 7),
  ('Was the ambience good (temperature, fresh air, lighting)?', 'YESNO', false, false, 8)
) AS v(label, kind, flag, urgent, ord);
