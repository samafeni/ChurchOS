-- Safeguarding department (the Safeguarding Officer leads it).
INSERT INTO "MinistryTeam" ("id", "parishId", "name", "kind", "description")
SELECT gen_random_uuid()::text, p."id", 'Safeguarding', 'DEPARTMENT', 'The Safeguarding Officer and team: keep children and vulnerable adults safe during services and events.'
FROM "Parish" p
WHERE NOT EXISTS (SELECT 1 FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND trim(t."name") ILIKE 'Safeguarding%');

-- The toilet checks during the service become the Safeguarding Officer's walk round (still every 45 minutes).
UPDATE "QaChecklist" c SET
  "name" = 'Safeguarding Officer: during the service',
  "teamId" = (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = c."parishId" AND trim(t."name") ILIKE 'Safeguarding%' ORDER BY t."createdAt" LIMIT 1),
  "rated" = false
WHERE c."name" = 'Toilets during the service';

UPDATE "QaChecklistItem" SET "active" = false
WHERE "checklistId" IN (SELECT "id" FROM "QaChecklist" WHERE "name" = 'Safeguarding Officer: during the service');

INSERT INTO "QaChecklistItem" ("id","checklistId","label","kind","flagOn","urgent","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.kind::"QaItemKind", v.flag, v.urgent, v.ord
FROM "QaChecklist" c CROSS JOIN (VALUES
  ('Toilets checked: safe, clean, no one needing help', 'CHECK', true, false, 0),
  ('Children''s room: at least two DBS-checked adults present', 'CHECK', true, false, 1),
  ('Children signed in, and only collected by their registered parent or carer', 'CHECK', true, false, 2),
  ('No child alone in corridors, toilets or outside', 'CHECK', true, false, 3),
  ('Entrance watched; outside doors not propped open; fire exits clear', 'CHECK', true, false, 4),
  ('First aid kit and accident book to hand', 'CHECK', true, false, 5),
  ('Livestream and photos not showing the children''s area', 'CHECK', true, false, 6),
  ('Anyone unwell, distressed or needing help?', 'YESNO', true, true, 7),
  ('Any safeguarding concern seen or reported? (brief details only; complete a concern form)', 'YESNO', true, true, 8)
) AS v(label, kind, flag, urgent, ord)
WHERE c."name" = 'Safeguarding Officer: during the service';
