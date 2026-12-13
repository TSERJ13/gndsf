-- "Solo Ladies" categories are for girls only.
ALTER TABLE "CategoryTemplate" ADD COLUMN IF NOT EXISTS "gender" "Gender";
ALTER TABLE "CompCategory" ADD COLUMN IF NOT EXISTS "gender" "Gender";
UPDATE "CategoryTemplate" SET "gender" = 'FEMALE' WHERE "group" LIKE 'Solo Ladies%';
UPDATE "CompCategory" SET "gender" = 'FEMALE' WHERE "group" LIKE 'Solo Ladies%';
