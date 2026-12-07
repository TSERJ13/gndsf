-- Several scheduled lessons per individual request + schedule e-mail tracking.
CREATE TABLE IF NOT EXISTS "SeminarRequestLesson" (
  "id" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL REFERENCES "SeminarIndividualRequest"("id") ON DELETE CASCADE,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS "SeminarRequestLesson_requestId_idx" ON "SeminarRequestLesson"("requestId");
ALTER TABLE "SeminarIndividualRequest" ADD COLUMN IF NOT EXISTS "scheduleSentAt" TIMESTAMP(3);
ALTER TABLE "SeminarIndividualRequest" ADD COLUMN IF NOT EXISTS "scheduleSig" TEXT;
-- carry over already scheduled single lessons
INSERT INTO "SeminarRequestLesson" ("id","requestId","startsAt","endsAt","sortOrder")
SELECT gen_random_uuid()::text, r."id", r."scheduledStart", r."scheduledEnd", 0
FROM "SeminarIndividualRequest" r
WHERE r."scheduledStart" IS NOT NULL AND r."scheduledEnd" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "SeminarRequestLesson" l WHERE l."requestId" = r."id");
