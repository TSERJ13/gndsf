-- When a club marked an athlete's fee as collected (for the payments journal).
ALTER TABLE "CompRegistration" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
UPDATE "CompRegistration" SET "paidAt" = "createdAt" WHERE "paid" = true AND "paidAt" IS NULL;
