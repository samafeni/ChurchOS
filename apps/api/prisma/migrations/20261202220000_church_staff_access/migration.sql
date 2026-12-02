-- Church staff access, as confirmed by the church on 02/12/2026.
-- Creates a person record for each @rccgcarlisle.org staff account if it
-- does not exist yet (no password: they set one via "Set up your account"),
-- then grants their role. Safe to re-run; changes are made in Admin > People.

WITH parish AS (
  SELECT id FROM "Parish" WHERE "isActive" = true ORDER BY "createdAt" ASC LIMIT 1
),
staff(email, first_name, last_name, role) AS (
  VALUES
    ('promise.uzoka@rccgcarlisle.org',      'Promise',  'Uzoka',     'MINISTER_IN_CHARGE'),
    ('oladiran.olafisoye@rccgcarlisle.org', 'Oladiran', 'Olafisoye', 'ADMIN'),
    ('esther.onuoha@rccgcarlisle.org',      'Esther',   'Onuoha',    'ADMIN'),
    ('samuel.ejeh@rccgcarlisle.org',        'Samuel',   'Ejeh',      'ADMIN')
)
INSERT INTO "Person" ("id", "parishId", "firstName", "lastName", "email", "status", "lifecycleStage", "pastoralStatus", "referralCode", "updatedAt")
SELECT gen_random_uuid()::text, parish.id, s.first_name, s.last_name, s.email, 'MEMBER', 'MEMBER', 'NEW',
       'RCCG-CPC-REF-' || upper(substr(md5(random()::text || s.email), 1, 8)), NOW()
FROM staff s CROSS JOIN parish
WHERE NOT EXISTS (SELECT 1 FROM "Person" p WHERE lower(p.email) = s.email);

INSERT INTO "PersonRole" ("id", "personId", "role", "grantedAt")
SELECT gen_random_uuid()::text, p.id, s.role::"RoleName", NOW()
FROM (VALUES
    ('promise.uzoka@rccgcarlisle.org',      'MINISTER_IN_CHARGE'),
    ('oladiran.olafisoye@rccgcarlisle.org', 'ADMIN'),
    ('esther.onuoha@rccgcarlisle.org',      'ADMIN'),
    ('samuel.ejeh@rccgcarlisle.org',        'ADMIN')
  ) AS s(email, role)
JOIN "Person" p ON lower(p.email) = s.email
ON CONFLICT ("personId", "role") DO NOTHING;
