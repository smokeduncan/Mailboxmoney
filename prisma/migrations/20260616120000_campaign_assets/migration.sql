-- CreateEnum
CREATE TYPE "CampaignAssetType" AS ENUM ('post', 'email', 'sms', 'ad', 'script', 'image', 'qr', 'landing_copy');

-- CreateEnum
CREATE TYPE "CampaignComplianceStatus" AS ENUM ('draft', 'needs_review', 'approved', 'rejected', 'archived');

-- Greenfield: remove legacy rows without org/rep context before restructuring.
DELETE FROM "CampaignApproval";
DELETE FROM "CampaignAsset";

-- CreateTable
CREATE TABLE "CampaignAssetRevision" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "revisionType" TEXT NOT NULL,
    "complianceStatus" "CampaignComplianceStatus",
    "snapshot" JSONB NOT NULL,
    "changedBy" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignAssetRevision_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "CampaignAsset" DROP COLUMN "channel",
DROP COLUMN "status",
ADD COLUMN     "ownerUserId" TEXT NOT NULL,
ADD COLUMN     "repProfileId" TEXT NOT NULL,
ADD COLUMN     "funnelSlug" TEXT NOT NULL,
ADD COLUMN     "assetType" "CampaignAssetType" NOT NULL,
ADD COLUMN     "targetAudience" TEXT,
ADD COLUMN     "complianceStatus" "CampaignComplianceStatus" NOT NULL DEFAULT 'draft',
ADD COLUMN     "createdBy" TEXT NOT NULL,
ADD COLUMN     "updatedBy" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "CampaignAsset_ownerUserId_idx" ON "CampaignAsset"("ownerUserId");

-- CreateIndex
CREATE INDEX "CampaignAsset_repProfileId_idx" ON "CampaignAsset"("repProfileId");

-- CreateIndex
CREATE INDEX "CampaignAsset_complianceStatus_idx" ON "CampaignAsset"("complianceStatus");

-- CreateIndex
CREATE INDEX "CampaignAsset_assetType_idx" ON "CampaignAsset"("assetType");

-- CreateIndex
CREATE INDEX "CampaignAsset_funnelSlug_idx" ON "CampaignAsset"("funnelSlug");

-- CreateIndex
CREATE INDEX "CampaignAssetRevision_assetId_createdAt_idx" ON "CampaignAssetRevision"("assetId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "CampaignApproval_assetId_idx" ON "CampaignApproval"("assetId");

-- AddForeignKey
ALTER TABLE "CampaignAsset" ADD CONSTRAINT "CampaignAsset_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignAsset" ADD CONSTRAINT "CampaignAsset_repProfileId_fkey" FOREIGN KEY ("repProfileId") REFERENCES "RepProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignAssetRevision" ADD CONSTRAINT "CampaignAssetRevision_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "CampaignAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'CampaignApproval_assetId_fkey'
  ) THEN
    ALTER TABLE "CampaignApproval"
      ADD CONSTRAINT "CampaignApproval_assetId_fkey"
      FOREIGN KEY ("assetId") REFERENCES "CampaignAsset"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
