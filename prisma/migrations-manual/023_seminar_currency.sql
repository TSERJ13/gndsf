-- Payment currency per seminar; EUR is the default.
ALTER TABLE "Seminar" ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'EUR';
-- if the column was created earlier with the GEL default:
ALTER TABLE "Seminar" ALTER COLUMN "currency" SET DEFAULT 'EUR';
