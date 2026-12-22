-- Marital status is required for everyone, children included (church
-- decision 22/12/2026). Existing children are under 18, so Single.
ALTER TABLE "FamilyChild" ADD COLUMN "maritalStatus" TEXT;
UPDATE "FamilyChild" SET "maritalStatus" = 'SINGLE' WHERE "maritalStatus" IS NULL;
