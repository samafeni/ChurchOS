-- Household size (gift issued when everyone is added) and the month a
-- member started attending.
ALTER TABLE "Family" ADD COLUMN "expectedSize" INTEGER;
ALTER TABLE "Person" ADD COLUMN "joinedChurchAt" TIMESTAMP(3);
