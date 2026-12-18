/*
  Warnings:

  - Added the required column `updatedAt` to the `ChatSession` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "PdfExportStatus" AS ENUM ('pending', 'processing', 'completed', 'failed');

-- AlterTable: Add updatedAt with default, then update existing rows
ALTER TABLE "ChatSession" ADD COLUMN "updatedAt" TIMESTAMP(3);
UPDATE "ChatSession" SET "updatedAt" = "createdAt" WHERE "updatedAt" IS NULL;
ALTER TABLE "ChatSession" ALTER COLUMN "updatedAt" SET NOT NULL;

-- AlterTable
ALTER TABLE "DreamLog" ADD COLUMN     "dreamDate" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "BlockedIp" (
    "id" TEXT NOT NULL,
    "ipAddress" VARCHAR(64) NOT NULL,
    "blockedBy" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlockedIp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PdfExport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chatSessionId" TEXT NOT NULL,
    "status" "PdfExportStatus" NOT NULL DEFAULT 'pending',
    "pdfUrl" TEXT,
    "errorMessage" TEXT,
    "sessionUpdatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "PdfExport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BlockedIp_ipAddress_key" ON "BlockedIp"("ipAddress");

-- CreateIndex
CREATE INDEX "PdfExport_userId_idx" ON "PdfExport"("userId");

-- CreateIndex
CREATE INDEX "PdfExport_chatSessionId_idx" ON "PdfExport"("chatSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "PdfExport_chatSessionId_sessionUpdatedAt_key" ON "PdfExport"("chatSessionId", "sessionUpdatedAt");

-- AddForeignKey
ALTER TABLE "PdfExport" ADD CONSTRAINT "PdfExport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PdfExport" ADD CONSTRAINT "PdfExport_chatSessionId_fkey" FOREIGN KEY ("chatSessionId") REFERENCES "ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
