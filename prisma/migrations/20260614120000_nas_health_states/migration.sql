-- AlterEnum
ALTER TYPE "IntegrationStatus" ADD VALUE 'misconfigured';
ALTER TYPE "IntegrationStatus" ADD VALUE 'unsupported';

-- AlterTable
ALTER TABLE "IntegrationConnection" ADD COLUMN     "lastCheckedAt" TIMESTAMP(3),
ADD COLUMN     "lastSuccessfulCheckAt" TIMESTAMP(3);
