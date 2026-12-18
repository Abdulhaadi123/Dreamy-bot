/*
  Warnings:

  - You are about to drop the column `amount` on the `Transaction` table. All the data in the column will be lost.
  - You are about to drop the column `stripePaymentId` on the `Transaction` table. All the data in the column will be lost.
  - You are about to drop the column `transactionType` on the `Transaction` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `Transaction` table. All the data in the column will be lost.
  - You are about to drop the column `stripeCustomerId` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `amount` on the `UserSubscription` table. All the data in the column will be lost.
  - You are about to drop the column `endDateTime` on the `UserSubscription` table. All the data in the column will be lost.
  - You are about to drop the column `planId` on the `UserSubscription` table. All the data in the column will be lost.
  - You are about to drop the column `startDateTime` on the `UserSubscription` table. All the data in the column will be lost.
  - You are about to drop the column `subscriptionId` on the `UserSubscription` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `UserSubscription` table. All the data in the column will be lost.
  - You are about to drop the `SubscriptionPlan` table. If the table is not empty, all the data it contains will be lost.
  - Made the column `description` on table `DreamLog` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `environment` to the `Transaction` table without a default value. This is not possible if the table is not empty.
  - Added the required column `price` to the `Transaction` table without a default value. This is not possible if the table is not empty.
  - Added the required column `productId` to the `Transaction` table without a default value. This is not possible if the table is not empty.
  - Added the required column `renewalNumber` to the `Transaction` table without a default value. This is not possible if the table is not empty.
  - Added the required column `transactionId` to the `Transaction` table without a default value. This is not possible if the table is not empty.
  - Added the required column `type` to the `Transaction` table without a default value. This is not possible if the table is not empty.
  - Added the required column `appUserId` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `environment` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `expirationAt` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `price` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `productId` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `purchasedAt` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `renewalNumber` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `store` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `transactionId` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.
  - Added the required column `type` to the `UserSubscription` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "Transaction" DROP CONSTRAINT "Transaction_userId_fkey";

-- DropForeignKey
ALTER TABLE "UserSubscription" DROP CONSTRAINT "UserSubscription_planId_fkey";

-- DropForeignKey
ALTER TABLE "UserSubscription" DROP CONSTRAINT "UserSubscription_userId_fkey";

-- AlterTable
ALTER TABLE "DreamLog" ALTER COLUMN "description" SET NOT NULL;

-- AlterTable
ALTER TABLE "Transaction" DROP COLUMN "amount",
DROP COLUMN "stripePaymentId",
DROP COLUMN "transactionType",
DROP COLUMN "userId",
ADD COLUMN     "appUserId" TEXT,
ADD COLUMN     "environment" TEXT NOT NULL,
ADD COLUMN     "price" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "productId" TEXT NOT NULL,
ADD COLUMN     "renewalNumber" INTEGER NOT NULL,
ADD COLUMN     "transactionId" TEXT NOT NULL,
ADD COLUMN     "type" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "stripeCustomerId";

-- AlterTable
ALTER TABLE "UserSubscription" DROP COLUMN "amount",
DROP COLUMN "endDateTime",
DROP COLUMN "planId",
DROP COLUMN "startDateTime",
DROP COLUMN "subscriptionId",
DROP COLUMN "userId",
ADD COLUMN     "appUserId" TEXT NOT NULL,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "environment" TEXT NOT NULL,
ADD COLUMN     "expirationAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "price" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "productId" TEXT NOT NULL,
ADD COLUMN     "purchasedAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "renewalNumber" INTEGER NOT NULL,
ADD COLUMN     "store" TEXT NOT NULL,
ADD COLUMN     "transactionId" TEXT NOT NULL,
ADD COLUMN     "type" TEXT NOT NULL,
ALTER COLUMN "status" SET DEFAULT true;

-- DropTable
DROP TABLE "SubscriptionPlan";

-- AddForeignKey
ALTER TABLE "UserSubscription" ADD CONSTRAINT "UserSubscription_appUserId_fkey" FOREIGN KEY ("appUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_appUserId_fkey" FOREIGN KEY ("appUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
