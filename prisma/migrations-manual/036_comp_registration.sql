-- Tournament entries (clubs register their athletes; admins add guests).
CREATE TABLE IF NOT EXISTS "CompRegistration" (
  "id" TEXT PRIMARY KEY,
  "competitionId" TEXT NOT NULL REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "categoryId" TEXT NOT NULL REFERENCES "CompCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "clubId" TEXT REFERENCES "Club"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "athleteId" TEXT REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "partnerId" TEXT REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "proName" TEXT,
  "guestName" TEXT,
  "guestClub" TEXT,
  "guestBirthYear" INTEGER,
  "fee" INTEGER,
  "paid" BOOLEAN NOT NULL DEFAULT false,
  "startNumber" INTEGER,
  "registeredById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "CompRegistration_categoryId_athleteId_key" ON "CompRegistration"("categoryId", "athleteId");
CREATE INDEX IF NOT EXISTS "CompRegistration_competitionId_idx" ON "CompRegistration"("competitionId");
CREATE INDEX IF NOT EXISTS "CompRegistration_clubId_idx" ON "CompRegistration"("clubId");
ALTER TABLE "CompRegistration" ENABLE ROW LEVEL SECURITY;
