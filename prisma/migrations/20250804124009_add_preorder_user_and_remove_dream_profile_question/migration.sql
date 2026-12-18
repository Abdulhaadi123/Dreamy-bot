/*
  Warnings:

  - You are about to drop the `DreamProfileQuestion` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "System" AS ENUM ('ios', 'android');

-- DropTable
DROP TABLE "DreamProfileQuestion";

-- CreateTable
CREATE TABLE "PreOrderUser" (
    "id" TEXT NOT NULL,
    "firstName" VARCHAR(50) NOT NULL,
    "lastName" VARCHAR(50) NOT NULL,
    "email" TEXT NOT NULL,
    "system" "System" NOT NULL,
    "termLengthMonths" INTEGER NOT NULL,
    "country" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PreOrderUser_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PreOrderUser_email_key" ON "PreOrderUser"("email");
