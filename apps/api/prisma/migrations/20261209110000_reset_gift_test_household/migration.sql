-- One-off clean-up after testing the welcome gift on 09/12/2026 with
-- samuel.ejeh234@gmail.com: remove the three test children and clear the
-- test code and its redeemed mark, so the gift figures start from zero.
-- The account, its member number and its roles are kept.
DELETE FROM "FamilyChild"
WHERE "firstName" IN ('Testchild', 'Testchild Two', 'Testchild Three')
  AND "familyId" IN (SELECT "familyId" FROM "Person" WHERE lower("email") = 'samuel.ejeh234@gmail.com' AND "familyId" IS NOT NULL);

UPDATE "Family"
SET "giftCode" = NULL, "giftCollectedAt" = NULL, "giftCollectedById" = NULL, "expectedSize" = NULL
WHERE "id" IN (SELECT "familyId" FROM "Person" WHERE lower("email") = 'samuel.ejeh234@gmail.com' AND "familyId" IS NOT NULL);
