-- Bookings a staff member made on the portal for another family: they are
-- staff bookings, so remove the staff member's own contact details from them.
UPDATE "FamilyThanksgiving" t
SET "contactName" = NULL, "phone" = NULL, "email" = NULL,
    "createdById" = COALESCE(t."createdById", t."personId"), "personId" = NULL, "source" = 'STAFF'
FROM "Person" p
WHERE t."source" = 'PORTAL' AND t."familyId" IS NOT NULL AND p."id" = t."personId"
  AND (p."familyId" IS NULL OR p."familyId" <> t."familyId");
