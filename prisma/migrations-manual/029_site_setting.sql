-- Small key/value settings the admin edits (first use: calendar colours).
CREATE TABLE IF NOT EXISTS "SiteSetting" (
  "key"   TEXT PRIMARY KEY,
  "value" TEXT NOT NULL
);
ALTER TABLE "SiteSetting" ENABLE ROW LEVEL SECURITY;
