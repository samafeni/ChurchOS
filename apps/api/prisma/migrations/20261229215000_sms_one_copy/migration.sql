-- Remember which number each text went to, so one phone never gets the same text twice.
ALTER TABLE "SmsLog" ADD COLUMN "to" TEXT;
CREATE INDEX "SmsLog_to_createdAt_idx" ON "SmsLog"("to", "createdAt");
