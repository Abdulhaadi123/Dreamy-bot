-- AlterTable
ALTER TABLE "ChatSession" ADD COLUMN     "userIP" TEXT,
ALTER COLUMN "userId" DROP NOT NULL;
