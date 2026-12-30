-- Copy every email sent to a person to other addresses (e.g. a personal inbox).
ALTER TABLE "Person" ADD COLUMN "copyEmailsTo" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Pastor Sam: copies of everything to his personal inbox, so nothing is missed.
UPDATE "Person" SET "copyEmailsTo" = ARRAY['samuelafeni@gmail.com']
WHERE lower("email") = 'pastor@rccgcarlisle.org';
