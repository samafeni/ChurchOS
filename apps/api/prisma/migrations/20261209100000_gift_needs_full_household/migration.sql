-- The welcome gift code now waits until everyone in the household has been
-- added. Withdraw codes handed out too early (household size never given,
-- or fewer people added than the size given). Codes already collected stay.
UPDATE "Family" f
SET "giftCode" = NULL
WHERE f."giftCode" IS NOT NULL
  AND f."giftCollectedAt" IS NULL
  AND (
    f."expectedSize" IS NULL
    OR (
      (SELECT count(*) FROM "Person" p WHERE p."familyId" = f."id")
      + (SELECT count(*) FROM "FamilyChild" c WHERE c."familyId" = f."id")
    ) < f."expectedSize"
  );
