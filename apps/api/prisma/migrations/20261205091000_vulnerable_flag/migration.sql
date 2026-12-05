-- Pastors-only "Vulnerable" flag (safeguarding), separate from "At risk".
CREATE TABLE "VulnerableFlag" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "note" TEXT,
    "setById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "VulnerableFlag_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VulnerableFlag_personId_key" ON "VulnerableFlag"("personId");
ALTER TABLE "VulnerableFlag" ADD CONSTRAINT "VulnerableFlag_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VulnerableFlag" ADD CONSTRAINT "VulnerableFlag_setById_fkey" FOREIGN KEY ("setById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
