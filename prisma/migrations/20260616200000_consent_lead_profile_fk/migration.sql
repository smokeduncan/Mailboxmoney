DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ConsentRecord_leadProfileId_fkey'
  ) THEN
    ALTER TABLE "ConsentRecord"
      ADD CONSTRAINT "ConsentRecord_leadProfileId_fkey"
      FOREIGN KEY ("leadProfileId") REFERENCES "LeadProfile"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'OutboundMessage_leadProfileId_fkey'
  ) THEN
    ALTER TABLE "OutboundMessage"
      ADD CONSTRAINT "OutboundMessage_leadProfileId_fkey"
      FOREIGN KEY ("leadProfileId") REFERENCES "LeadProfile"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'AiCall_leadProfileId_fkey'
  ) THEN
    ALTER TABLE "AiCall"
      ADD CONSTRAINT "AiCall_leadProfileId_fkey"
      FOREIGN KEY ("leadProfileId") REFERENCES "LeadProfile"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
