-- Seminar organizer role, judges' exam category, simplified private-lesson requests.
-- Run once in the Supabase SQL editor (ALTER TYPE ... ADD VALUE must be its own statement).
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SEMINAR_ORGANIZER';

ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "organizerId" TEXT;
DO $$ BEGIN
  ALTER TABLE "Seminar" ADD CONSTRAINT "Seminar_organizerId_fkey"
    FOREIGN KEY ("organizerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "Seminar_organizerId_idx" ON "Seminar"("organizerId");

ALTER TABLE "SeminarRegistration" ADD COLUMN IF NOT EXISTS "examCategory" INTEGER;

ALTER TABLE "SeminarIndividualRequest" ALTER COLUMN "coachId" DROP NOT NULL;
ALTER TABLE "SeminarIndividualRequest" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "SeminarIndividualRequest" DROP CONSTRAINT IF EXISTS "SeminarIndividualRequest_coachId_fkey";
ALTER TABLE "SeminarIndividualRequest" ADD CONSTRAINT "SeminarIndividualRequest_coachId_fkey"
  FOREIGN KEY ("coachId") REFERENCES "SeminarCoach"("id") ON DELETE SET NULL ON UPDATE CASCADE;
