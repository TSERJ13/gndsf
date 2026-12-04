-- MIGRATION: seminar sign-up without an account (name / surname / studio),
-- with athlete / coach / judge roles. Additive + relaxes one NOT NULL.
-- Idempotent. Applied to production 2026-12-05.
DO $$ BEGIN CREATE TYPE "SeminarParticipantRole" AS ENUM ('ATHLETE','COACH','JUDGE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE "SeminarRegistration" ADD COLUMN IF NOT EXISTS "role" "SeminarParticipantRole" NOT NULL DEFAULT 'ATHLETE';
ALTER TABLE "SeminarIndividualRequest" ALTER COLUMN "athleteId" DROP NOT NULL;
ALTER TABLE "SeminarIndividualRequest" ADD COLUMN IF NOT EXISTS "fullName" TEXT;
ALTER TABLE "SeminarIndividualRequest" ADD COLUMN IF NOT EXISTS "clubName" TEXT;
ALTER TABLE "SeminarIndividualRequest" ADD COLUMN IF NOT EXISTS "partnerName" TEXT;
-- athlete FK: keep requests if an athlete is ever deleted
ALTER TABLE "SeminarIndividualRequest" DROP CONSTRAINT IF EXISTS "SeminarIndividualRequest_athleteId_fkey";
ALTER TABLE "SeminarIndividualRequest" ADD CONSTRAINT "SeminarIndividualRequest_athleteId_fkey"
  FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE SET NULL ON UPDATE CASCADE;
