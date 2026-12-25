-- A third kind of ministry group (Community Outreach), and the names the
-- church uses for its groups and leaders (empty = the built-in defaults).
ALTER TYPE "GroupKind" ADD VALUE IF NOT EXISTS 'COMMUNITY';
ALTER TABLE "ParishSettings" ADD COLUMN IF NOT EXISTS "ministryNamesJson" JSONB;
