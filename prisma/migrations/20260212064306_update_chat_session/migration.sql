/*
  Warnings:

  - You are about to drop the column `updatedAt` on the `ChatSession` table. All the data in the column will be lost.
  - You are about to drop the column `dreamDate` on the `DreamLog` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ChatSession" DROP COLUMN "updatedAt";

-- AlterTable
ALTER TABLE "DreamLog" DROP COLUMN "dreamDate";
