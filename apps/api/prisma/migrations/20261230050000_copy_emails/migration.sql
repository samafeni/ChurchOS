-- Copy every email sent to a person to other addresses (e.g. a personal inbox).
-- Each church's starting copies come from its config (church-config
-- emailCopies), set once on start-up; Super Admins change them after.
ALTER TABLE "Person" ADD COLUMN "copyEmailsTo" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
