-- Video archive (/videos): recordings hosted on YouTube.
CREATE TABLE IF NOT EXISTS "Video" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "titleEn" TEXT,
  "youtubeId" TEXT NOT NULL,
  "cover" TEXT,
  "eventDate" TIMESTAMP(3),
  "published" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Video_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Video_published_eventDate_idx" ON "Video" ("published", "eventDate");
