-- AlterTable
ALTER TABLE "ConsentRecord" ADD COLUMN IF NOT EXISTS "leadProfileId" TEXT;
ALTER TABLE "ConsentRecord" ADD COLUMN IF NOT EXISTS "repProfileId" TEXT;
ALTER TABLE "ConsentRecord" ADD COLUMN IF NOT EXISTS "capturedText" TEXT;
ALTER TABLE "ConsentRecord" ADD COLUMN IF NOT EXISTS "context" JSONB;
ALTER TABLE "ConsentRecord" ADD COLUMN IF NOT EXISTS "recordedBy" TEXT;
ALTER TABLE "ConsentRecord" ADD COLUMN IF NOT EXISTS "revokedAt" TIMESTAMP(3);

-- Remove orphan rows before enforcing session FK
DELETE FROM "ConsentRecord"
WHERE "sessionId" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "FunnelSession" WHERE "FunnelSession"."id" = "ConsentRecord"."sessionId"
  );

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ConsentRecord_sessionId_fkey'
  ) THEN
    ALTER TABLE "ConsentRecord"
      ADD CONSTRAINT "ConsentRecord_sessionId_fkey"
      FOREIGN KEY ("sessionId") REFERENCES "FunnelSession"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ConsentRecord_repProfileId_fkey'
  ) THEN
    ALTER TABLE "ConsentRecord"
      ADD CONSTRAINT "ConsentRecord_repProfileId_fkey"
      FOREIGN KEY ("repProfileId") REFERENCES "RepProfile"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ConsentRecord_sessionId_channel_createdAt_idx"
  ON "ConsentRecord"("sessionId", "channel", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "ConsentRecord_leadProfileId_createdAt_idx"
  ON "ConsentRecord"("leadProfileId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "ConsentRecord_repProfileId_createdAt_idx"
  ON "ConsentRecord"("repProfileId", "createdAt" DESC);

-- DropIndex (replaced by composite index)
DROP INDEX IF EXISTS "ConsentRecord_sessionId_idx";
