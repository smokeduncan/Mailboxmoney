-- AlterTable
ALTER TABLE "AiCall" ADD COLUMN "leadProfileId" TEXT;
ALTER TABLE "AiCall" ADD COLUMN "repProfileId" TEXT;
ALTER TABLE "AiCall" ADD COLUMN "followUpJobId" TEXT;
ALTER TABLE "AiCall" ADD COLUMN "hermesActionId" TEXT;
ALTER TABLE "AiCall" ADD COLUMN "script" TEXT NOT NULL DEFAULT '';
ALTER TABLE "AiCall" ADD COLUMN "failureReason" TEXT;
ALTER TABLE "AiCall" ADD COLUMN "providerRef" TEXT;
ALTER TABLE "AiCall" ADD COLUMN "approvedAt" TIMESTAMP(3);
ALTER TABLE "AiCall" ADD COLUMN "startedAt" TIMESTAMP(3);
ALTER TABLE "AiCall" ADD COLUMN "endedAt" TIMESTAMP(3);
ALTER TABLE "AiCall" ADD COLUMN "createdBy" TEXT;
ALTER TABLE "AiCall" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "AiCall" AS ac
SET "repProfileId" = fs."repProfileId"
FROM "FunnelSession" AS fs
WHERE ac."sessionId" = fs."id" AND ac."repProfileId" IS NULL;

ALTER TABLE "AiCall" ALTER COLUMN "repProfileId" SET NOT NULL;
ALTER TABLE "AiCall" ALTER COLUMN "updatedAt" DROP DEFAULT;

CREATE UNIQUE INDEX "AiCall_followUpJobId_key" ON "AiCall"("followUpJobId");
CREATE INDEX "AiCall_sessionId_createdAt_idx" ON "AiCall"("sessionId", "createdAt" DESC);
CREATE INDEX "AiCall_status_scheduledAt_idx" ON "AiCall"("status", "scheduledAt");

ALTER TABLE "AiCall" ADD CONSTRAINT "AiCall_repProfileId_fkey" FOREIGN KEY ("repProfileId") REFERENCES "RepProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiCall" ADD CONSTRAINT "AiCall_followUpJobId_fkey" FOREIGN KEY ("followUpJobId") REFERENCES "FollowUpJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
