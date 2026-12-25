-- People counted at a meeting whose gender/age group couldn't be recognised
-- (e.g. Teams guests joining as "iPhone" or a phone number).
ALTER TABLE "AttendanceRecord" ADD COLUMN "unidentified" INTEGER NOT NULL DEFAULT 0;
