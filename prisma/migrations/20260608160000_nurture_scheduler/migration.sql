-- AlterTable
ALTER TABLE "FollowUpJob" ADD COLUMN "sequenceKey" TEXT;
ALTER TABLE "FollowUpJob" ADD COLUMN "stepIndex" INTEGER;
ALTER TABLE "FollowUpJob" ADD COLUMN "scheduledBy" TEXT;
ALTER TABLE "FollowUpJob" ADD COLUMN "processedAt" TIMESTAMP(3);
ALTER TABLE "FollowUpJob" ADD COLUMN "failureReason" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "FollowUpJob_sessionId_sequenceKey_stepIndex_key"
  ON "FollowUpJob"("sessionId", "sequenceKey", "stepIndex");
CREATE INDEX "FollowUpJob_status_scheduledAt_idx" ON "FollowUpJob"("status", "scheduledAt");
