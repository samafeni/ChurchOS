-- Two Sunday services: the 10:00 Solemn Service and the 11:00 Celebration
-- Service (which opens with Sunday School, 11:00-11:30). Data-only change.
-- On a fresh database these statements match nothing and the seed creates
-- both events instead.

UPDATE "Event"
SET "title" = 'Celebration Service',
    "description" = 'Joyful, vibrant praise, prayer and preaching for the whole family. Sunday School runs from 11:00 to 11:30.',
    "startsAt" = date_trunc('day', "startsAt") + interval '11 hours',
    "endsAt"   = date_trunc('day', "startsAt") + interval '13 hours',
    "updatedAt" = NOW()
WHERE "id" = 'recurring-sunday-worship';

INSERT INTO "Event" ("id", "parishId", "title", "type", "format", "description", "startsAt", "endsAt", "venue",
                     "isRecurring", "recurrenceRule", "publishState", "createdAt", "updatedAt")
SELECT 'recurring-sunday-solemn', e."parishId", 'Solemn Service', e."type", 'IN_PERSON',
       'A quiet, reverent hour of worship, hymns and the Word, followed by coffee and fellowship.',
       date_trunc('day', e."startsAt") + interval '10 hours',
       date_trunc('day', e."startsAt") + interval '11 hours',
       e."venue", true, 'FREQ=WEEKLY;BYDAY=SU', e."publishState", NOW(), NOW()
FROM "Event" e
WHERE e."id" = 'recurring-sunday-worship'
ON CONFLICT ("id") DO NOTHING;

UPDATE "ParishSettings"
SET "serviceTimesJson" = '{"solemnService":{"start":"10:00","end":"11:00"},"sundaySchool":{"start":"11:00","end":"11:30"},"celebrationService":{"start":"11:00","end":"13:00"},"wednesdayMidweek":{"start":"19:00","end":"20:00","format":"ONLINE"}}'::jsonb
WHERE "serviceTimesJson" ? 'sundayWorship';
