-- AlterTable
ALTER TABLE "NasSyncState" ADD COLUMN     "lastOrdersSyncAt" TIMESTAMP(3),
ADD COLUMN     "lastMembersSyncAt" TIMESTAMP(3),
ADD COLUMN     "state" JSONB;

-- AlterTable
ALTER TABLE "ExternalEvent" ADD COLUMN     "externalId" TEXT;

-- CreateIndex
CREATE INDEX "ExternalEvent_provider_externalId_idx" ON "ExternalEvent"("provider", "externalId");
