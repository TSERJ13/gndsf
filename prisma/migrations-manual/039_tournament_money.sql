-- Tournament organizer + club → organizer payments.
-- CompRegistration.paid now means "the athlete brought the fee to the club" (set by the club).
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "organizerId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE IF NOT EXISTS "CompPayment" (
  "id" TEXT PRIMARY KEY,
  "competitionId" TEXT NOT NULL REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "clubId" TEXT REFERENCES "Club"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "guestClub" TEXT,
  "amount" INTEGER NOT NULL,
  "method" TEXT NOT NULL DEFAULT 'CASH',
  "note" TEXT,
  "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "CompPayment_competitionId_idx" ON "CompPayment"("competitionId");
CREATE INDEX IF NOT EXISTS "CompPayment_clubId_idx" ON "CompPayment"("clubId");
ALTER TABLE "CompPayment" ENABLE ROW LEVEL SECURITY;
-- applied on prod together with: UPDATE "CompRegistration" SET "paid" = false WHERE "paid" = true; (old meaning reset)
