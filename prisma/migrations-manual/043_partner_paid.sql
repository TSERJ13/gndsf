-- In a couple each partner brings their half of the fee separately.
ALTER TABLE "CompRegistration" ADD COLUMN IF NOT EXISTS "partnerPaid" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompRegistration" ADD COLUMN IF NOT EXISTS "partnerPaidAt" TIMESTAMP(3);
-- Couples already marked as paid: both halves were brought.
UPDATE "CompRegistration" SET "partnerPaid" = true, "partnerPaidAt" = "paidAt" WHERE "paid" = true AND "partnerId" IS NOT NULL;
