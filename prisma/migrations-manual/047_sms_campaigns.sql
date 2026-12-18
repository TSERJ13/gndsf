-- SMS manager (Portal → SMS): one row per bulk send + one per recipient.
CREATE TABLE IF NOT EXISTS "SmsCampaign" (
  "id" TEXT PRIMARY KEY,
  "text" TEXT NOT NULL,
  "audience" TEXT NOT NULL,
  "total" INTEGER NOT NULL DEFAULT 0,
  "sent" INTEGER NOT NULL DEFAULT 0,
  "failed" INTEGER NOT NULL DEFAULT 0,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SmsCampaign_createdAt_idx" ON "SmsCampaign" ("createdAt");
CREATE TABLE IF NOT EXISTS "SmsRecipient" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL REFERENCES "SmsCampaign"("id") ON DELETE CASCADE,
  "phone" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "ok" BOOLEAN NOT NULL DEFAULT false,
  "error" TEXT
);
CREATE INDEX IF NOT EXISTS "SmsRecipient_campaignId_idx" ON "SmsRecipient" ("campaignId");
ALTER TABLE "SmsCampaign" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SmsRecipient" ENABLE ROW LEVEL SECURITY;
