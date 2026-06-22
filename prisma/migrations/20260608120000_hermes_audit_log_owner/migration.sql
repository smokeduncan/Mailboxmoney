-- AlterTable
ALTER TABLE "HermesAuditLog" ADD COLUMN "ownerUserId" TEXT;
ALTER TABLE "HermesAuditLog" ADD COLUMN "actor" TEXT;

-- Backfill existing rows (greenfield; no rows expected)
UPDATE "HermesAuditLog" SET "ownerUserId" = 'unknown' WHERE "ownerUserId" IS NULL;

ALTER TABLE "HermesAuditLog" ALTER COLUMN "ownerUserId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "HermesAuditLog_ownerUserId_createdAt_idx" ON "HermesAuditLog"("ownerUserId", "createdAt" DESC);
CREATE INDEX "HermesAuditLog_actionId_createdAt_idx" ON "HermesAuditLog"("actionId", "createdAt" DESC);
