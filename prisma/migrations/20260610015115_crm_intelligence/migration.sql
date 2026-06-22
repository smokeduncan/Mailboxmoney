-- CreateEnum
CREATE TYPE "LeadPipelineStage" AS ENUM ('new', 'engaged', 'hot', 'booked', 'purchased', 'joined', 'nurture', 'closed', 'do_not_contact');

-- CreateEnum
CREATE TYPE "LeadIntentClass" AS ENUM ('product_buyer', 'business_prospect', 'existing_rep', 'support', 'skeptical', 'nurture', 'unknown');

-- CreateEnum
CREATE TYPE "LeadScoreBand" AS ENUM ('hot', 'warm', 'cold');

-- CreateEnum
CREATE TYPE "LeadTaskStatus" AS ENUM ('pending', 'completed', 'cancelled');

-- CreateTable
CREATE TABLE "LeadProfile" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "repProfileId" TEXT NOT NULL,
    "displayName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "location" TEXT,
    "timezone" TEXT,
    "preferredContact" TEXT,
    "pipelineStage" "LeadPipelineStage" NOT NULL DEFAULT 'new',
    "intentClass" "LeadIntentClass" NOT NULL DEFAULT 'unknown',
    "score" INTEGER NOT NULL DEFAULT 0,
    "scoreBand" "LeadScoreBand" NOT NULL DEFAULT 'cold',
    "scoreReason" TEXT,
    "summary" TEXT,
    "nextBestAction" TEXT,
    "objections" TEXT[],
    "interestSignals" TEXT[],
    "riskFlags" TEXT[],
    "doNotContact" BOOLEAN NOT NULL DEFAULT false,
    "repLockedFields" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConversationExtraction" (
    "id" TEXT NOT NULL,
    "leadProfileId" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "evidence" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConversationExtraction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadStageHistory" (
    "id" TEXT NOT NULL,
    "leadProfileId" TEXT NOT NULL,
    "fromStage" "LeadPipelineStage",
    "toStage" "LeadPipelineStage" NOT NULL,
    "reason" TEXT,
    "changedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadStageHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadTask" (
    "id" TEXT NOT NULL,
    "leadProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "channel" "FollowUpChannel",
    "status" "LeadTaskStatus" NOT NULL DEFAULT 'pending',
    "requiresConsent" BOOLEAN NOT NULL DEFAULT false,
    "blockedByConsent" BOOLEAN NOT NULL DEFAULT false,
    "dueAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadNote" (
    "id" TEXT NOT NULL,
    "leadProfileId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadSignal" (
    "id" TEXT NOT NULL,
    "leadProfileId" TEXT NOT NULL,
    "signalType" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "evidence" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadSignal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LeadProfile_sessionId_key" ON "LeadProfile"("sessionId");

-- CreateIndex
CREATE INDEX "LeadProfile_repProfileId_idx" ON "LeadProfile"("repProfileId");

-- CreateIndex
CREATE INDEX "LeadProfile_pipelineStage_idx" ON "LeadProfile"("pipelineStage");

-- CreateIndex
CREATE INDEX "LeadProfile_scoreBand_idx" ON "LeadProfile"("scoreBand");

-- CreateIndex
CREATE INDEX "ConversationExtraction_leadProfileId_idx" ON "ConversationExtraction"("leadProfileId");

-- CreateIndex
CREATE INDEX "LeadStageHistory_leadProfileId_idx" ON "LeadStageHistory"("leadProfileId");

-- CreateIndex
CREATE INDEX "LeadTask_leadProfileId_idx" ON "LeadTask"("leadProfileId");

-- CreateIndex
CREATE INDEX "LeadNote_leadProfileId_idx" ON "LeadNote"("leadProfileId");

-- CreateIndex
CREATE INDEX "LeadSignal_leadProfileId_idx" ON "LeadSignal"("leadProfileId");

-- AddForeignKey
ALTER TABLE "LeadProfile" ADD CONSTRAINT "LeadProfile_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "FunnelSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadProfile" ADD CONSTRAINT "LeadProfile_repProfileId_fkey" FOREIGN KEY ("repProfileId") REFERENCES "RepProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationExtraction" ADD CONSTRAINT "ConversationExtraction_leadProfileId_fkey" FOREIGN KEY ("leadProfileId") REFERENCES "LeadProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadStageHistory" ADD CONSTRAINT "LeadStageHistory_leadProfileId_fkey" FOREIGN KEY ("leadProfileId") REFERENCES "LeadProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadTask" ADD CONSTRAINT "LeadTask_leadProfileId_fkey" FOREIGN KEY ("leadProfileId") REFERENCES "LeadProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadNote" ADD CONSTRAINT "LeadNote_leadProfileId_fkey" FOREIGN KEY ("leadProfileId") REFERENCES "LeadProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadSignal" ADD CONSTRAINT "LeadSignal_leadProfileId_fkey" FOREIGN KEY ("leadProfileId") REFERENCES "LeadProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
