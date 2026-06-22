-- CreateEnum
CREATE TYPE "KnowledgeDocCategory" AS ENUM ('product', 'opportunity', 'faq', 'disclaimer', 'rebuttal');

-- AlterTable
ALTER TABLE "KnowledgeDoc" DROP COLUMN IF EXISTS "embedding";
ALTER TABLE "KnowledgeDoc" ADD COLUMN IF NOT EXISTS "category" "KnowledgeDocCategory";
ALTER TABLE "KnowledgeDoc" ADD COLUMN IF NOT EXISTS "source" TEXT;

UPDATE "KnowledgeDoc"
SET "category" = 'faq'
WHERE "category" IS NULL;

UPDATE "KnowledgeDoc"
SET "source" = 'manual'
WHERE "source" IS NULL;

ALTER TABLE "KnowledgeDoc" ALTER COLUMN "category" SET NOT NULL;
ALTER TABLE "KnowledgeDoc" ALTER COLUMN "source" SET NOT NULL;
