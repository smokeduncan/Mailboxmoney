-- CreateEnum
CREATE TYPE "OutboundMessageStatus" AS ENUM ('pending_approval', 'approved', 'sent', 'failed', 'rejected', 'cancelled');

-- CreateTable
CREATE TABLE "OutboundMessage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "leadProfileId" TEXT,
    "repProfileId" TEXT NOT NULL,
    "followUpJobId" TEXT,
    "hermesActionId" TEXT,
    "channel" "FollowUpChannel" NOT NULL,
    "status" "OutboundMessageStatus" NOT NULL DEFAULT 'pending_approval',
    "recipient" TEXT NOT NULL,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "optOutAppended" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "providerRef" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutboundMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OutboundMessage_followUpJobId_key" ON "OutboundMessage"("followUpJobId");
CREATE INDEX "OutboundMessage_sessionId_createdAt_idx" ON "OutboundMessage"("sessionId", "createdAt" DESC);
CREATE INDEX "OutboundMessage_status_createdAt_idx" ON "OutboundMessage"("status", "createdAt" DESC);
CREATE INDEX "OutboundMessage_hermesActionId_idx" ON "OutboundMessage"("hermesActionId");

-- AddForeignKey
ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "FunnelSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_repProfileId_fkey" FOREIGN KEY ("repProfileId") REFERENCES "RepProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_followUpJobId_fkey" FOREIGN KEY ("followUpJobId") REFERENCES "FollowUpJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
