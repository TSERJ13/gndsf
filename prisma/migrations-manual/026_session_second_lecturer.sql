-- A seminar session can have a second lecturer.
ALTER TABLE "SeminarSession" ADD COLUMN IF NOT EXISTS "coach2Id" TEXT REFERENCES "SeminarCoach"("id") ON DELETE SET NULL;
