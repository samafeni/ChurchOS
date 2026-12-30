-- Online meetings and live streams (confirmed by the church on 30/12/2026).
--  - Sunday services, Revival Tent and Crossover Service: on site and live on YouTube
--  - Wednesday Midweek, the weekday 6am Tongues & Declaration call and the
--    Sunday 8pm Online Prayer Meeting: on the church Teams meeting
-- Times are UK time; January is GMT, so UTC = UK time here.

UPDATE "Event"
SET "format" = 'HYBRID', "onlineJoinLink" = 'https://www.youtube.com/@rccgcarlisle/live', "updatedAt" = NOW()
WHERE "id" IN ('recurring-sunday-worship', 'recurring-sunday-solemn', 'recurring-revival-tent', 'recurring-crossover-service');

UPDATE "Event"
SET "onlineJoinLink" = 'https://teams.microsoft.com/meet/367810943632546?p=ujKcqiuWZr0jETqvtS', "updatedAt" = NOW()
WHERE "id" = 'recurring-wednesday-midweek' AND "onlineJoinLink" IS NULL;

WITH parish AS (SELECT id FROM "Parish" WHERE "isActive" = true ORDER BY "createdAt" ASC LIMIT 1)
INSERT INTO "Event" ("id", "parishId", "title", "type", "format", "description", "startsAt", "endsAt", "venue", "onlineJoinLink",
                     "isRecurring", "recurrenceRule", "publishState", "publishedAt", "createdAt", "updatedAt")
SELECT e.id, parish.id, e.title, e.type::"EventType", 'ONLINE', e.description, e.starts, e.ends, NULL,
       'https://teams.microsoft.com/meet/367810943632546?p=ujKcqiuWZr0jETqvtS',
       true, e.rule, 'SCHEDULED', NOW(), NOW(), NOW()
FROM parish CROSS JOIN (VALUES
  ('recurring-tongues-declaration', 'Tongues & Declaration Call', 'TONGUES_AND_DECLARATION',
   E'Start your day in God''s presence with our Tongues & Declaration Call, Monday to Friday, 6:00am to 6:30am on Microsoft Teams.\n\nCome and pray, make powerful declarations, and be strengthened for the day ahead. Be refreshed, be empowered: begin your day with God.\n\nMeeting ID: 367 810 943 632 546\nPasscode: RCCG',
   TIMESTAMP '2026-12-31 06:00:00', TIMESTAMP '2026-12-31 06:30:00', 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'),
  ('recurring-sunday-prayer', 'Online Prayer Meeting', 'PRAYER_NIGHT',
   E'Join us every Sunday night, 8:00pm to 9:00pm on Microsoft Teams, as we come together to pray and intercede for our city, the church and our families.\n\nWhere two or three gather in His name, He is there in their midst.\n\nMeeting ID: 367 810 943 632 546\nPasscode: RCCG',
   TIMESTAMP '2027-01-03 20:00:00', TIMESTAMP '2027-01-03 21:00:00', 'FREQ=WEEKLY;BYDAY=SU')
) AS e(id, title, type, description, starts, ends, rule)
ON CONFLICT ("id") DO NOTHING;
