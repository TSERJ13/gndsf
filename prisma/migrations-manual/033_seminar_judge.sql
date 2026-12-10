-- Judges attending a seminar (not the exam): own role and price.
ALTER TYPE "SeminarParticipantRole" ADD VALUE IF NOT EXISTS 'SEMINAR_JUDGE';
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "priceJudge" INTEGER;
