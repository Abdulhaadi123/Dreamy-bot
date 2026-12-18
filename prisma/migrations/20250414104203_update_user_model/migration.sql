/*
  Warnings:

  - You are about to drop the column `emailVerified` on the `User` table. All the data in the column will be lost.
  - You are about to drop the `EmailVerificationRequest` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Session` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `firstName` to the `User` table without a default value. This is not possible if the table is not empty.
  - Added the required column `lastName` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "EmailVerificationRequest" DROP CONSTRAINT "EmailVerificationRequest_userId_fkey";

-- DropForeignKey
ALTER TABLE "Session" DROP CONSTRAINT "Session_userId_fkey";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "emailVerified",
ADD COLUMN     "birthday" TIMESTAMP(3),
ADD COLUMN     "firstName" VARCHAR(50) NOT NULL,
ADD COLUMN     "forgotPasswordCode" TEXT NOT NULL DEFAULT '0',
ADD COLUMN     "gender" TEXT,
ADD COLUMN     "lastName" VARCHAR(50) NOT NULL,
ADD COLUMN     "verificationCode" TEXT NOT NULL DEFAULT '0',
ADD COLUMN     "verificationCodeExpires" TEXT,
ADD COLUMN     "verified" BOOLEAN NOT NULL DEFAULT false;

-- DropTable
DROP TABLE "EmailVerificationRequest";

-- DropTable
DROP TABLE "Session";
