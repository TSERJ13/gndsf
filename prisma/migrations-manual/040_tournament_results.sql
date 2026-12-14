-- Tournament results per category (place, ties, round) + per-category publish flag.
ALTER TABLE "CompRegistration" ADD COLUMN IF NOT EXISTS "place" INTEGER;
ALTER TABLE "CompRegistration" ADD COLUMN IF NOT EXISTS "placeTo" INTEGER;
ALTER TABLE "CompRegistration" ADD COLUMN IF NOT EXISTS "round" TEXT;
ALTER TABLE "CompCategory" ADD COLUMN IF NOT EXISTS "resultsPublished" BOOLEAN NOT NULL DEFAULT false;
