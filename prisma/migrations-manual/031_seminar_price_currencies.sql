-- Per-group price currency for seminars (null = use Seminar.currency)
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "currencyReg" TEXT;
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "currencyExam" TEXT;
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "currencyIndividual" TEXT;
