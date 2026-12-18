/*
  Warnings:

  - You are about to drop the column `summary` on the `DreamLog` table. All the data in the column will be lost.
  - Added the required column `alignedAction` to the `DreamLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `dreamEntry` to the `DreamLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `shortText` to the `DreamLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `summarizedAnalysis` to the `DreamLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `thoughtReflection` to the `DreamLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `title` to the `DreamLog` table without a default value. This is not possible if the table is not empty.
  - Added the required column `manifests` to the `Symbol` table without a default value. This is not possible if the table is not empty.
  - Added the required column `triggers` to the `Symbol` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "DreamLog" DROP COLUMN "summary",
ADD COLUMN     "alignedAction" TEXT NOT NULL,
ADD COLUMN     "dreamEntry" TEXT NOT NULL,
ADD COLUMN     "shortText" TEXT NOT NULL,
ADD COLUMN     "summarizedAnalysis" TEXT NOT NULL,
ADD COLUMN     "thoughtReflection" TEXT NOT NULL,
ADD COLUMN     "title" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Symbol" ADD COLUMN     "manifests" TEXT NOT NULL,
ADD COLUMN     "triggers" TEXT NOT NULL;
