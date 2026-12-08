-- Studio registration: the application is held here until the e-mail code and the SMS code are both confirmed.
CREATE TABLE IF NOT EXISTS "StudioSignup" (
  "id"            TEXT PRIMARY KEY,
  "email"         TEXT NOT NULL,
  "phone"         TEXT NOT NULL,
  "name"          TEXT NOT NULL,
  "city"          TEXT NOT NULL,
  "contactName"   TEXT NOT NULL,
  "passwordHash"  TEXT NOT NULL,
  "logoUrl"       TEXT,
  "emailCodeHash" TEXT,
  "smsHash"       TEXT,
  "emailOk"       BOOLEAN NOT NULL DEFAULT false,
  "phoneOk"       BOOLEAN NOT NULL DEFAULT false,
  "emailTries"    INTEGER NOT NULL DEFAULT 0,
  "smsTries"      INTEGER NOT NULL DEFAULT 0,
  "emailSends"    INTEGER NOT NULL DEFAULT 0,
  "smsSends"      INTEGER NOT NULL DEFAULT 0,
  "emailSentAt"   TIMESTAMP(3),
  "smsSentAt"     TIMESTAMP(3),
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "StudioSignup_createdAt_idx" ON "StudioSignup" ("createdAt");
ALTER TABLE "StudioSignup" ENABLE ROW LEVEL SECURITY;
