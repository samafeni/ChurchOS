-- After-service (closing down) checklists for Media, Hospitality, Junior Church and Protocol.

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","anchor","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Media: after service', NULL, ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 'END', 15, -45, NULL, 30, 102
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","kind","flagOn","urgent","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.kind::"QaItemKind", v.flag, v.urgent, v.ord FROM c CROSS JOIN (VALUES ('Livestream ended and checked on the channel', 'CHECK', true, false, 0), ('Recording saved and backed up', 'CHECK', true, false, 1), ('Microphones off, batteries out to charge', 'CHECK', true, false, 2), ('Projector, screens and sound desk switched off', 'CHECK', true, false, 3), ('Cables and equipment packed away and stored', 'CHECK', true, false, 4), ('Any equipment fault to report?', 'YESNO', true, false, 5)) AS v(label, kind, flag, urgent, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","anchor","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Hospitality: after service', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Hospitality%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 'END', 15, -45, NULL, 30, 103
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","kind","flagOn","urgent","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.kind::"QaItemKind", v.flag, v.urgent, v.ord FROM c CROSS JOIN (VALUES ('Kitchen cleaned and surfaces wiped', 'CHECK', true, false, 0), ('Leftover food stored safely or disposed of', 'CHECK', true, false, 1), ('Cups, plates and urns washed and put away', 'CHECK', true, false, 2), ('Bins emptied and taken out', 'CHECK', true, false, 3), ('Supplies needed for next week? (tea, coffee, cups)', 'YESNO', true, false, 4)) AS v(label, kind, flag, urgent, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","anchor","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Junior Church: after service', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Junior Church%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 'END', 15, -30, NULL, 30, 104
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","kind","flagOn","urgent","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.kind::"QaItemKind", v.flag, v.urgent, v.ord FROM c CROSS JOIN (VALUES ('Every child handed back to their parent or carer', 'CHECK', true, false, 0), ('Register completed and signed out', 'CHECK', true, false, 1), ('Room tidy, toys and materials put away', 'CHECK', true, false, 2), ('Any accident, incident or concern today?', 'YESNO', true, true, 3)) AS v(label, kind, flag, urgent, ord);

WITH c AS (
  INSERT INTO "QaChecklist" ("id","parishId","name","teamId","appliesTo","rated","anchor","opensMinutesBefore","dueMinutesBefore","repeatEveryMinutes","callMinutesBefore","sortOrder")
  SELECT gen_random_uuid()::text, p."id", 'Protocol: after service', (SELECT t."id" FROM "MinistryTeam" t WHERE t."parishId" = p."id" AND t."kind" = 'DEPARTMENT' AND trim(t."name") ILIKE 'Protocol%' ORDER BY t."createdAt" LIMIT 1), ARRAY['SUNDAY','EVENT']::"QaServiceKind"[], false, 'END', 15, -45, NULL, 30, 105
  FROM "Parish" p
  RETURNING "id"
)
INSERT INTO "QaChecklistItem" ("id","checklistId","label","kind","flagOn","urgent","sortOrder")
SELECT gen_random_uuid()::text, c."id", v.label, v.kind::"QaItemKind", v.flag, v.urgent, v.ord FROM c CROSS JOIN (VALUES ('Guest minister seen off', 'CHECK', true, false, 0), ('Honorarium or gift given', 'CHECK', true, false, 1), ('Minister''s area cleared (water, Bible, seat)', 'CHECK', true, false, 2), ('Anything to report to the Pastor?', 'YESNO', true, false, 3)) AS v(label, kind, flag, urgent, ord);
