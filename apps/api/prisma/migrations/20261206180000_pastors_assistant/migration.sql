-- Pastor's Assistant (WhatsApp agent)
CREATE TYPE "WaConversationStatus" AS ENUM ('OPEN', 'NEEDS_HUMAN', 'HUMAN', 'OPTED_OUT');
CREATE TYPE "WaAuthor" AS ENUM ('USER', 'ASSISTANT', 'STAFF');
CREATE TYPE "WaHandoverReason" AS ENUM ('SAFEGUARDING', 'ASKED_FOR_PERSON', 'MONEY', 'COMPLAINT', 'ENQUIRY', 'OTHER');

CREATE TABLE "WaConversation" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "profileName" TEXT,
    "personId" TEXT,
    "status" "WaConversationStatus" NOT NULL DEFAULT 'OPEN',
    "noticeSentAt" TIMESTAMP(3),
    "lastInboundAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WaConversation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WaConversation_phone_key" ON "WaConversation"("phone");
CREATE INDEX "WaConversation_status_updatedAt_idx" ON "WaConversation"("status", "updatedAt");
ALTER TABLE "WaConversation" ADD CONSTRAINT "WaConversation_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "WaMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "author" "WaAuthor" NOT NULL,
    "body" TEXT NOT NULL,
    "twilioSid" TEXT,
    "staffId" TEXT,
    "actions" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WaMessage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WaMessage_twilioSid_key" ON "WaMessage"("twilioSid");
CREATE INDEX "WaMessage_conversationId_createdAt_idx" ON "WaMessage"("conversationId", "createdAt");
ALTER TABLE "WaMessage" ADD CONSTRAINT "WaMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "WaConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "WaHandover" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "reason" "WaHandoverReason" NOT NULL,
    "summary" TEXT NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WaHandover_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "WaHandover_resolvedAt_createdAt_idx" ON "WaHandover"("resolvedAt", "createdAt");
ALTER TABLE "WaHandover" ADD CONSTRAINT "WaHandover_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "WaConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Appointment" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'WEB';
