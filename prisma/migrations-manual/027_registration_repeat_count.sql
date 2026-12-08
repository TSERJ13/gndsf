-- Counts repeated sign-ups under the same name (limit: 5 repeats per person per seminar).
ALTER TABLE "SeminarRegistration" ADD COLUMN IF NOT EXISTS "repeatCount" INTEGER NOT NULL DEFAULT 0;
