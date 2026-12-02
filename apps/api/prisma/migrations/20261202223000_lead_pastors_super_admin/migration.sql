-- Lead pastors are Super Admins (confirmed by the church on 02/12/2026).
-- Creates their person records if missing (they set a password via
-- "Set up your account"), then grants SUPER_ADMIN. Safe to re-run.

WITH parish AS (
  SELECT id FROM "Parish" WHERE "isActive" = true ORDER BY "createdAt" ASC LIMIT 1
),
staff(email, first_name, last_name) AS (
  VALUES
    ('samuel.afeni@rccgcarlisle.org',     'Samuel',     'Afeni'),
    ('christabel.afeni@rccgcarlisle.org', 'Christabel', 'Afeni')
)
INSERT INTO "Person" ("id", "parishId", "firstName", "lastName", "email", "status", "lifecycleStage", "pastoralStatus", "referralCode", "updatedAt")
SELECT gen_random_uuid()::text, parish.id, s.first_name, s.last_name, s.email, 'MEMBER', 'MEMBER', 'NEW',
       'RCCG-CPC-REF-' || upper(substr(md5(random()::text || s.email), 1, 8)), NOW()
FROM staff s CROSS JOIN parish
WHERE NOT EXISTS (SELECT 1 FROM "Person" p WHERE lower(p.email) = s.email);

INSERT INTO "PersonRole" ("id", "personId", "role", "grantedAt")
SELECT gen_random_uuid()::text, p.id, 'SUPER_ADMIN'::"RoleName", NOW()
FROM "Person" p
WHERE lower(p.email) IN ('samuel.afeni@rccgcarlisle.org', 'christabel.afeni@rccgcarlisle.org')
ON CONFLICT ("personId", "role") DO NOTHING;
