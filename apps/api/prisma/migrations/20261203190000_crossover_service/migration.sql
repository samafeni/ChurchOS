-- Crossover Service: special service on the last day of every year,
-- 9pm to 11pm UK time, at the centre and live online (church, 03/12/2026).
WITH parish AS (SELECT id FROM "Parish" WHERE "isActive" = true ORDER BY "createdAt" ASC LIMIT 1)
INSERT INTO "Event" ("id", "parishId", "title", "type", "format", "description", "startsAt", "endsAt", "venue", "onlineJoinLink",
                     "isRecurring", "recurrenceRule", "publishState", "publishedAt", "createdAt", "updatedAt")
SELECT 'recurring-crossover-service', parish.id, 'Crossover Service', 'OTHER', 'HYBRID',
       'Our special service on the last night of the year: thanksgiving for the year behind us and prayer into the year ahead. Bring the whole family. At Botcherby Community Centre and live online.',
       TIMESTAMP '2026-12-31 21:00:00', TIMESTAMP '2026-12-31 23:00:00',
       'Botcherby Community Centre, Victoria Road, Carlisle, CA1 2UE', 'https://www.youtube.com/@rccgcarlisle/live',
       true, 'FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=31', 'SCHEDULED', NOW(), NOW(), NOW()
FROM parish
ON CONFLICT ("id") DO NOTHING;
