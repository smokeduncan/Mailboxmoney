-- CreateEnum
CREATE TYPE "HermesActionLevel" AS ENUM ('observe', 'draft', 'recommend', 'execute_with_limits', 'approval_required', 'forbidden');

-- AlterTable
ALTER TABLE "HermesAuthorization" ADD COLUMN IF NOT EXISTS "allowedActions" JSONB;
ALTER TABLE "HermesAuthorization" ADD COLUMN IF NOT EXISTS "limits" JSONB;
ALTER TABLE "HermesAuthorization" ADD COLUMN IF NOT EXISTS "complianceSettings" JSONB;
ALTER TABLE "HermesAuthorization" ADD COLUMN IF NOT EXISTS "integrationPermissions" JSONB;
ALTER TABLE "HermesAuthorization" ADD COLUMN IF NOT EXISTS "revokedAt" TIMESTAMP(3);
ALTER TABLE "HermesAuthorization" ADD COLUMN IF NOT EXISTS "revokedBy" TEXT;
ALTER TABLE "HermesAuthorization" ADD COLUMN IF NOT EXISTS "revocationReason" TEXT;

UPDATE "HermesAuthorization"
SET
  "allowedActions" = COALESCE("allowedActions", '{}'::jsonb),
  "limits" = COALESCE("limits", '{}'::jsonb),
  "complianceSettings" = COALESCE("complianceSettings", '{}'::jsonb),
  "integrationPermissions" = COALESCE("integrationPermissions", '{}'::jsonb)
WHERE
  "allowedActions" IS NULL
  OR "limits" IS NULL
  OR "complianceSettings" IS NULL
  OR "integrationPermissions" IS NULL;

ALTER TABLE "HermesAuthorization" ALTER COLUMN "allowedActions" SET NOT NULL;
ALTER TABLE "HermesAuthorization" ALTER COLUMN "limits" SET NOT NULL;
ALTER TABLE "HermesAuthorization" ALTER COLUMN "complianceSettings" SET NOT NULL;
ALTER TABLE "HermesAuthorization" ALTER COLUMN "integrationPermissions" SET NOT NULL;
