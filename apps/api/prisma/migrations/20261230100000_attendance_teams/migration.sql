-- Which departments take the attendance head count (shown the Attendance tab).
-- A setting on the department, so renaming it keeps the tab; starts on for
-- departments called Ushers/Ushering or Protocol.
ALTER TABLE "MinistryTeam" ADD COLUMN "takesAttendance" BOOLEAN NOT NULL DEFAULT false;
UPDATE "MinistryTeam" SET "takesAttendance" = true
WHERE "kind" = 'DEPARTMENT' AND "name" ~* '^\s*(ushers?|ushering|protocol)\M';
