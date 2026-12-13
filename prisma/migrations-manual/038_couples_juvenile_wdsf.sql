-- Couples 6/8-Dance Juvenile 1+2 follow WDSF ages like the other Juvenile 1+2 (2015–2020 in 2026).
UPDATE "CategoryTemplate" SET "minAge" = 6 WHERE "id" IN ('tpl-32','tpl-34');
UPDATE "CompCategory" SET "minAge" = 6 WHERE "group" = 'Couples Qualification' AND "name" IN ('6-Dance Juvenile 1+2','8-Dance Juvenile 1+2') AND "minAge" = 8 AND "maxAge" = 11;
