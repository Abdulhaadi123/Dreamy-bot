-- AlterTable
ALTER TABLE "AiConfiguration" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "AiModels" (
    "id" TEXT NOT NULL,
    "modelName" TEXT NOT NULL,
    "modelCode" TEXT NOT NULL,

    CONSTRAINT "AiModels_pkey" PRIMARY KEY ("id")
);
