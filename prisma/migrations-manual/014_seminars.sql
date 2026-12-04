-- MIGRATION: seminars / masterclasses (GNDSF Congress, Jan 2027).
-- Idempotent. NOT yet applied to production: run it BEFORE deploying the
-- code from branch feature/seminars.

DO $$ BEGIN CREATE TYPE "SeminarSessionKind" AS ENUM ('GROUP_MASTERCLASS','JUDGES_SEMINAR','QUALIFICATION_EXAM'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "SeminarRegStatus" AS ENUM ('PENDING','CONFIRMED','WAITLIST','CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "SeminarRequestStatus" AS ENUM ('PENDING','SCHEDULED','DECLINED','CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "Seminar" (
  "id" TEXT PRIMARY KEY,
  "slug" TEXT NOT NULL UNIQUE,
  "title" TEXT NOT NULL,
  "titleEn" TEXT,
  "description" TEXT,
  "descriptionEn" TEXT,
  "city" TEXT NOT NULL,
  "venue" TEXT,
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3) NOT NULL,
  "registrationDeadline" TIMESTAMP(3),
  "contactPhone" TEXT,
  "coverUrl" TEXT,
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "registrationOpen" BOOLEAN NOT NULL DEFAULT true,
  "individualOpen" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "SeminarCoach" (
  "id" TEXT PRIMARY KEY,
  "seminarId" TEXT NOT NULL REFERENCES "Seminar"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "nameEn" TEXT,
  "country" TEXT,
  "photoUrl" TEXT,
  "discipline" "Discipline",
  "bio" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS "SeminarCoach_seminarId_idx" ON "SeminarCoach"("seminarId");

CREATE TABLE IF NOT EXISTS "SeminarSession" (
  "id" TEXT PRIMARY KEY,
  "seminarId" TEXT NOT NULL REFERENCES "Seminar"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "coachId" TEXT REFERENCES "SeminarCoach"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "kind" "SeminarSessionKind" NOT NULL,
  "discipline" "Discipline",
  "title" TEXT NOT NULL,
  "titleEn" TEXT,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "room" TEXT,
  "capacity" INTEGER,
  "priceGel" INTEGER,
  "notes" TEXT
);
CREATE INDEX IF NOT EXISTS "SeminarSession_seminarId_startsAt_idx" ON "SeminarSession"("seminarId","startsAt");

CREATE TABLE IF NOT EXISTS "SeminarRegistration" (
  "id" TEXT PRIMARY KEY,
  "seminarId" TEXT NOT NULL REFERENCES "Seminar"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "sessionId" TEXT NOT NULL REFERENCES "SeminarSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "athleteId" TEXT REFERENCES "Athlete"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "fullName" TEXT NOT NULL,
  "email" TEXT,
  "phone" TEXT,
  "clubName" TEXT,
  "status" "SeminarRegStatus" NOT NULL DEFAULT 'PENDING',
  "note" TEXT,
  "registeredById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "SeminarRegistration_sessionId_athleteId_key" ON "SeminarRegistration"("sessionId","athleteId");
CREATE INDEX IF NOT EXISTS "SeminarRegistration_seminarId_idx" ON "SeminarRegistration"("seminarId");
CREATE INDEX IF NOT EXISTS "SeminarRegistration_athleteId_idx" ON "SeminarRegistration"("athleteId");

CREATE TABLE IF NOT EXISTS "SeminarIndividualRequest" (
  "id" TEXT PRIMARY KEY,
  "seminarId" TEXT NOT NULL REFERENCES "Seminar"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "coachId" TEXT NOT NULL REFERENCES "SeminarCoach"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "athleteId" TEXT NOT NULL REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "partnerAthleteId" TEXT,
  "discipline" "Discipline",
  "lessons" INTEGER NOT NULL DEFAULT 1,
  "preferredDay" TIMESTAMP(3),
  "preferredTime" TEXT,
  "note" TEXT,
  "contactPhone" TEXT,
  "status" "SeminarRequestStatus" NOT NULL DEFAULT 'PENDING',
  "scheduledStart" TIMESTAMP(3),
  "scheduledEnd" TIMESTAMP(3),
  "adminNote" TEXT,
  "requestedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SeminarIndividualRequest_seminarId_status_idx" ON "SeminarIndividualRequest"("seminarId","status");
CREATE INDEX IF NOT EXISTS "SeminarIndividualRequest_athleteId_idx" ON "SeminarIndividualRequest"("athleteId");

-- Same lock-down as 010: the app uses Prisma (BYPASSRLS); the public REST API must not see these.
ALTER TABLE "Seminar" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SeminarCoach" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SeminarSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SeminarRegistration" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SeminarIndividualRequest" ENABLE ROW LEVEL SECURITY;
