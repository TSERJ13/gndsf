-- Halls + a lecturer and a hall on every individual lesson (calendar).
CREATE TABLE IF NOT EXISTS "SeminarHall" (
  "id" TEXT PRIMARY KEY,
  "seminarId" TEXT NOT NULL REFERENCES "Seminar"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "note" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS "SeminarHall_seminarId_idx" ON "SeminarHall"("seminarId");
ALTER TABLE "SeminarRequestLesson" ADD COLUMN IF NOT EXISTS "coachId" TEXT REFERENCES "SeminarCoach"("id") ON DELETE SET NULL;
ALTER TABLE "SeminarRequestLesson" ADD COLUMN IF NOT EXISTS "hallId" TEXT REFERENCES "SeminarHall"("id") ON DELETE SET NULL;
-- existing lessons keep the lecturer their request had
UPDATE "SeminarRequestLesson" l SET "coachId" = r."coachId"
FROM "SeminarIndividualRequest" r WHERE r."id" = l."requestId" AND l."coachId" IS NULL;
