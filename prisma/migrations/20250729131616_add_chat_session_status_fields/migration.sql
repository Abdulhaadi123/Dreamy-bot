-- AlterTable
ALTER TABLE "ChatSession" ADD COLUMN     "endChatStatus" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "errorMessage" TEXT,
ADD COLUMN     "statusCode" TEXT;
