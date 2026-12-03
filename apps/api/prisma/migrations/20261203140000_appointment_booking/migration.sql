-- Appointment booking flow: what the meeting is about, notes back to the
-- person, and when the morning reminder went out.
ALTER TABLE "Appointment" ADD COLUMN "reason" TEXT;
ALTER TABLE "Appointment" ADD COLUMN "responseNote" TEXT;
ALTER TABLE "Appointment" ADD COLUMN "reminderSentAt" TIMESTAMP(3);
