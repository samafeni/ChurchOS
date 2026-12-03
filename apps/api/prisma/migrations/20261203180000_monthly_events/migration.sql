-- Regular monthly events (confirmed by the church on 03/12/2026). They roll
-- on to the next month by themselves once each one has finished.
--  - Clean Carlisle: 3rd Saturday of the month, 2pm to 4pm
--  - Revival Tent: last Saturday of the month, 6pm to 9pm, on site and online
-- Times are UK time; December is GMT, so UTC = UK time here.

WITH parish AS (SELECT id FROM "Parish" WHERE "isActive" = true ORDER BY "createdAt" ASC LIMIT 1)
INSERT INTO "Event" ("id", "parishId", "title", "type", "format", "description", "startsAt", "endsAt", "venue", "onlineJoinLink",
                     "isRecurring", "recurrenceRule", "publishState", "publishedAt", "createdAt", "updatedAt")
SELECT e.id, parish.id, e.title, e.type::"EventType", e.format::"EventFormat", e.description, e.starts, e.ends,
       'Botcherby Community Centre, Victoria Road, Carlisle, CA1 2UE', e.link,
       true, e.rule, 'SCHEDULED', NOW(), NOW(), NOW()
FROM parish CROSS JOIN (VALUES
  ('recurring-clean-carlisle', 'Clean Carlisle', 'OUTREACH', 'IN_PERSON',
   'Our monthly community clean-up. Meet at Botcherby Community Centre, pick up gloves and a litter picker, and help care for our neighbourhood. Everyone welcome; under-18s with a parent or guardian.',
   TIMESTAMP '2026-12-19 14:00:00', TIMESTAMP '2026-12-19 16:00:00', NULL, 'FREQ=MONTHLY;BYDAY=SA;BYSETPOS=3'),
  ('recurring-revival-tent', 'Revival Tent', 'PRAYER_NIGHT', 'HYBRID',
   'Three hours of praying in the Holy Spirit, worship and the Word, on the last Saturday of every month. Join us at Botcherby Community Centre or live online.',
   TIMESTAMP '2026-12-26 18:00:00', TIMESTAMP '2026-12-26 21:00:00', 'https://www.youtube.com/@rccgcarlisle/live', 'FREQ=MONTHLY;BYDAY=SA;BYSETPOS=-1')
) AS e(id, title, type, format, description, starts, ends, link, rule)
ON CONFLICT ("id") DO NOTHING;
