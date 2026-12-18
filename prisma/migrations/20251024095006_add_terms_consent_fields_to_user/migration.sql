-- AlterTable
ALTER TABLE "User" ADD COLUMN     "termsConsent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "termsConsentAt" TIMESTAMP(3);
