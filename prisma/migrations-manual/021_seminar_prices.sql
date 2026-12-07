-- Seminar prices (GEL) for the finance overview. Run once in the Supabase SQL editor.
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "priceAthlete" INTEGER;
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "priceCoach" INTEGER;
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "priceExam3" INTEGER;
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "priceExam2" INTEGER;
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "priceExam1" INTEGER;
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "priceIndividual" INTEGER;
