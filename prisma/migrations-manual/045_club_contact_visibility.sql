-- Who sees a studio's phone and e-mail on its public page:
-- public = everyone, members = signed-in users only (default), hidden = nobody.
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "contactVisibility" TEXT NOT NULL DEFAULT 'members';
