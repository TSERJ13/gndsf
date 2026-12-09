-- Athlete citizenship (ISO 3166-1 alpha-2 code, e.g. GE). Run BEFORE deploying the code that uses it.
ALTER TABLE "Athlete" ADD COLUMN IF NOT EXISTS "citizenship" TEXT;
