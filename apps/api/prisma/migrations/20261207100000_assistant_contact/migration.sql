-- Contact details a visitor shares in a chat, for follow-up.
ALTER TABLE "WaConversation" ADD COLUMN "contactName" TEXT;
ALTER TABLE "WaConversation" ADD COLUMN "contactEmail" TEXT;
ALTER TABLE "WaConversation" ADD COLUMN "contactPhone" TEXT;
