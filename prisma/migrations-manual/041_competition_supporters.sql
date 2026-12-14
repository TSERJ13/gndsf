-- "Supported by" line on the tournament page.
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "supporters" TEXT;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "supportersEn" TEXT;
