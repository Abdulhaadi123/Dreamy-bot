/*
  Warnings:

  - You are about to drop the column `entries` on the `MemoryBank` table. All the data in the column will be lost.
  - Added the required column `summary` to the `MemoryBank` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "ChatSession" ADD COLUMN     "memorySummary" TEXT;

-- AlterTable
ALTER TABLE "MemoryBank" DROP COLUMN "entries",
ADD COLUMN     "summary" TEXT NOT NULL;
