-- Always use the full name: "RCCG Carlisle Prayer Chapel", never "RCCG Carlisle" alone.
UPDATE "CommunicationTemplate"
SET "subject" = regexp_replace("subject", 'RCCG Carlisle(?! Prayer Chapel)', 'RCCG Carlisle Prayer Chapel', 'g'),
    "body"    = regexp_replace("body",    'RCCG Carlisle(?! Prayer Chapel)', 'RCCG Carlisle Prayer Chapel', 'g'),
    "updatedAt" = NOW()
WHERE "subject" ~ 'RCCG Carlisle(?! Prayer Chapel)' OR "body" ~ 'RCCG Carlisle(?! Prayer Chapel)';

UPDATE "Parish" SET "name" = 'RCCG Carlisle Prayer Chapel', "updatedAt" = NOW() WHERE "name" = 'RCCG Carlisle';
