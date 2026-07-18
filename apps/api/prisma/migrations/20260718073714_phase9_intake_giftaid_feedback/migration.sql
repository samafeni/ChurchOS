-- DropForeignKey
ALTER TABLE "GiftAidDeclaration" DROP CONSTRAINT "GiftAidDeclaration_personId_fkey";

-- AlterTable
ALTER TABLE "Feedback" ADD COLUMN     "guestEmail" TEXT,
ADD COLUMN     "guestName" TEXT;

-- AlterTable
ALTER TABLE "GiftAidDeclaration" ADD COLUMN     "email" TEXT,
ALTER COLUMN "personId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "intakeNotes" JSONB;

-- AddForeignKey
ALTER TABLE "GiftAidDeclaration" ADD CONSTRAINT "GiftAidDeclaration_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
