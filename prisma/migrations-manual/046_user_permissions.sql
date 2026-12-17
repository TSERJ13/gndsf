-- Per-user permissions for federation staff (President, Vice-President, Secretary).
-- permissionsCustom = false → the role's default capabilities apply.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "permissionsCustom" BOOLEAN NOT NULL DEFAULT false;
