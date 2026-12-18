/*
  Warnings:

  - A unique constraint covering the columns `[promptSlug]` on the table `AiConfiguration` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `promptSlug` to the `AiConfiguration` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "AiConfiguration" ADD COLUMN     "promptSlug" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "DreamLog" ADD COLUMN     "dreamDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE UNIQUE INDEX "AiConfiguration_promptSlug_key" ON "AiConfiguration"("promptSlug");
