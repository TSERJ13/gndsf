-- Which of the club's names to show: Georgian (ka) or English (en).
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "nameLang" TEXT NOT NULL DEFAULT 'ka';
