-- MIGRATION: bookable private-lesson slots + SMS-send log (rate limiting).
-- Additive, idempotent. Applied to production 2026-12-05.
CREATE TABLE IF NOT EXISTS "SeminarSlot" (
  "id" TEXT PRIMARY KEY,
  "seminarId" TEXT NOT NULL REFERENCES "Seminar"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "coachId" TEXT NOT NULL REFERENCES "SeminarCoach"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "room" TEXT,
  "bookedAt" TIMESTAMP(3),
  "fullName" TEXT,
  "clubName" TEXT,
  "phone" TEXT,
  "partnerName" TEXT,
  "discipline" "Discipline",
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SeminarSlot_seminarId_startsAt_idx" ON "SeminarSlot"("seminarId","startsAt");
CREATE INDEX IF NOT EXISTS "SeminarSlot_coachId_startsAt_idx" ON "SeminarSlot"("coachId","startsAt");

CREATE TABLE IF NOT EXISTS "SeminarSmsSend" (
  "id" TEXT PRIMARY KEY,
  "phone" TEXT NOT NULL,
  "ipHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "SeminarSmsSend_phone_createdAt_idx" ON "SeminarSmsSend"("phone","createdAt");
CREATE INDEX IF NOT EXISTS "SeminarSmsSend_ipHash_createdAt_idx" ON "SeminarSmsSend"("ipHash","createdAt");

ALTER TABLE "SeminarSlot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SeminarSmsSend" ENABLE ROW LEVEL SECURITY;
