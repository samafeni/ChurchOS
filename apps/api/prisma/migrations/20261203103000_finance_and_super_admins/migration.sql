-- Confirmed by the church on 03/12/2026: Samuel Ejeh joins the lead
-- pastors as Super Admin, and all three hold Finance Admin (giving,
-- Gift Aid, finance reports). Safe to re-run.

WITH parish AS (
  SELECT id FROM "Parish" WHERE "isActive" = true ORDER BY "createdAt" ASC LIMIT 1
),
staff(email, first_name, last_name) AS (
  VALUES ('samuel.ejeh@rccgcarlisle.org', 'Samuel', 'Ejeh')
)
INSERT INTO "Person" ("id", "parishId", "firstName", "lastName", "email", "status", "lifecycleStage", "pastoralStatus", "referralCode", "updatedAt")
SELECT gen_random_uuid()::text, parish.id, s.first_name, s.last_name, s.email, 'MEMBER', 'MEMBER', 'NEW',
       'RCCG-CPC-REF-' || upper(substr(md5(random()::text || s.email), 1, 8)), NOW()
FROM staff s CROSS JOIN parish
WHERE NOT EXISTS (SELECT 1 FROM "Person" p WHERE lower(p.email) = s.email);

INSERT INTO "PersonRole" ("id", "personId", "role", "grantedAt")
SELECT gen_random_uuid()::text, p.id, r.role::"RoleName", NOW()
FROM "Person" p
CROSS JOIN (VALUES ('SUPER_ADMIN'), ('FINANCE_ADMIN')) AS r(role)
WHERE lower(p.email) IN (
  'samuel.ejeh@rccgcarlisle.org',
  'samuel.afeni@rccgcarlisle.org',
  'christabel.afeni@rccgcarlisle.org'
)
ON CONFLICT ("personId", "role") DO NOTHING;
