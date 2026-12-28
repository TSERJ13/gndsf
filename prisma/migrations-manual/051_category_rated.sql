-- Categories whose results do not count for the rating (beginners, B finals, …).
ALTER TABLE "CompCategory" ADD COLUMN IF NOT EXISTS "rated" BOOLEAN NOT NULL DEFAULT true;
