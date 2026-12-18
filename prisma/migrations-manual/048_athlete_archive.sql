-- Archive instead of delete: an archived athlete keeps all data (history, results)
-- and can be restored; hidden everywhere while isActive = false.
ALTER TABLE "Athlete" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Athlete_isActive_idx" ON "Athlete" ("isActive");
