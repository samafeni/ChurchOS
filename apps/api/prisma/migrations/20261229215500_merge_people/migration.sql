-- Other email addresses for one person (kept when duplicate records are merged).
ALTER TABLE "Person" ADD COLUMN "alternativeEmails" TEXT[] DEFAULT ARRAY[]::TEXT[];
