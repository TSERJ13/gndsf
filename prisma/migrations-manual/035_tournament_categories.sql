-- Tournament registration: standard category library + per-tournament categories.
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "registrationOpen" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "registrationDeadline" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'GEL';
DO $$ BEGIN CREATE TYPE "CategoryFormat" AS ENUM ('SOLO','COUPLE','DUO','PROAM'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS "CategoryTemplate" (
  "id" TEXT PRIMARY KEY, "group" TEXT NOT NULL, "name" TEXT NOT NULL, "format" "CategoryFormat" NOT NULL,
  "minAge" INTEGER, "maxAge" INTEGER, "dances" TEXT NOT NULL DEFAULT '', "fee" INTEGER, "sortOrder" INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS "CompCategory" (
  "id" TEXT PRIMARY KEY, "competitionId" TEXT NOT NULL REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "number" INTEGER NOT NULL, "group" TEXT NOT NULL, "name" TEXT NOT NULL, "format" "CategoryFormat" NOT NULL,
  "minAge" INTEGER, "maxAge" INTEGER, "dances" TEXT NOT NULL DEFAULT '', "fee" INTEGER, "day" DATE, "startTime" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "CompCategory_competitionId_idx" ON "CompCategory"("competitionId");
ALTER TABLE "CategoryTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CompCategory" ENABLE ROW LEVEL SECURITY;
-- Standard categories (Georgian Cup 2026 invitation; ages = WDSF age in the competition year)
INSERT INTO "CategoryTemplate" ("id","group","name","format","minAge","maxAge","dances","fee","sortOrder") VALUES
  ('tpl-01','Solo Ladies Qualification (Basic)','S 1-Dance Beginners - Juvenile 1','SOLO',5,9,'Cha',40,1),
  ('tpl-02','Solo Ladies Qualification (Basic)','S 1-Dance Beginners - Juvenile 2','SOLO',10,11,'Cha',40,2),
  ('tpl-03','Solo Ladies Qualification (Basic)','S 1-Dance Beginners - Junior 1','SOLO',12,13,'Cha',40,3),
  ('tpl-04','Solo Ladies Qualification (Basic)','S 1-Dance Beginners - Junior 2+','SOLO',14,NULL,'Cha',40,4),
  ('tpl-05','Solo Ladies Qualification (Basic)','S 2-Dance Juvenile 1','SOLO',5,9,'W Cha',40,5),
  ('tpl-06','Solo Ladies Qualification (Basic)','S 2-Dance Juvenile 2','SOLO',10,11,'W Cha',40,6),
  ('tpl-07','Solo Ladies Qualification (Basic)','S 2-Dance Junior 1','SOLO',12,13,'W Cha',40,7),
  ('tpl-08','Solo Ladies Qualification (Basic)','S 2-Dance Junior 2+','SOLO',14,NULL,'W Cha',40,8),
  ('tpl-09','Solo Ladies Qualification (Basic)','S 4-Dance Juvenile 1+2','SOLO',6,11,'W Q Cha J',60,9),
  ('tpl-10','Solo Ladies Qualification (Basic)','S 4-Dance Junior 1','SOLO',12,13,'W Q Cha J',60,10),
  ('tpl-11','Solo Ladies Qualification (Basic)','S 4-Dance Junior 2+','SOLO',14,NULL,'W Q Cha J',60,11),
  ('tpl-12','Solo Ladies Combination (St+La)','S 6-Dance Juvenile 1+2','SOLO',6,11,'W T Q S Cha J',60,12),
  ('tpl-13','Solo Ladies Combination (St+La)','S 6-Dance Junior 1','SOLO',12,13,'W T Q S Cha J',60,13),
  ('tpl-14','Solo Ladies Combination (St+La)','S 6-Dance Junior 2+','SOLO',14,NULL,'W T Q S Cha J',60,14),
  ('tpl-15','Solo Ladies Combination (St+La)','S 8-Dance Juvenile 1+2','SOLO',6,11,'W T V Q S Cha R J',60,15),
  ('tpl-16','Solo Ladies Combination (St+La)','S 8-Dance Junior 1','SOLO',12,13,'W T V Q S Cha R J',60,16),
  ('tpl-17','Solo Ladies Combination (St+La)','S 8-Dance Junior 2+','SOLO',14,NULL,'W T V Q S Cha R J',60,17),
  ('tpl-18','Solo Ladies Standard','S 5-Dance Junior 1','SOLO',12,13,'W T V F Q',60,18),
  ('tpl-19','Solo Ladies Standard','S 5-Dance Junior 2','SOLO',14,15,'W T V F Q',60,19),
  ('tpl-20','Solo Ladies Standard','S 5-Dance Youth+Adult','SOLO',16,NULL,'W T V F Q',60,20),
  ('tpl-21','Solo Ladies Latin','S 4-Dance Juvenile 1+2','SOLO',6,11,'S Cha R J',60,21),
  ('tpl-22','Solo Ladies Latin','S 5-Dance Junior 1','SOLO',12,13,'S Cha R Pd J',60,22),
  ('tpl-23','Solo Ladies Latin','S 5-Dance Junior 2','SOLO',14,15,'S Cha R Pd J',60,23),
  ('tpl-24','Solo Ladies Latin','S 5-Dance Youth','SOLO',16,18,'S Cha R Pd J',60,24),
  ('tpl-25','Solo Ladies Latin','S 5-Dance Adult','SOLO',19,NULL,'S Cha R Pd J',60,25),
  ('tpl-26','Couples Qualification (Basic)','1-Dance Juvenile 1+2','COUPLE',6,11,'Cha',40,26),
  ('tpl-27','Couples Qualification (Basic)','1-Dance Junior 1+2','COUPLE',12,15,'Cha',40,27),
  ('tpl-28','Couples Qualification (Basic)','2-Dance Juvenile 1+2','COUPLE',6,11,'W Cha',40,28),
  ('tpl-29','Couples Qualification (Basic)','2-Dance Junior 1+2','COUPLE',12,15,'W Cha',40,29),
  ('tpl-30','Couples Qualification (Basic)','4-Dance Juvenile 1+2','COUPLE',6,11,'W Q Cha J',60,30),
  ('tpl-31','Couples Qualification (Basic)','4-Dance Junior 1+2','COUPLE',12,15,'W Q Cha J',60,31),
  ('tpl-32','Couples Qualification','6-Dance Juvenile 1+2','COUPLE',8,11,'W T Q S Cha J',60,32),
  ('tpl-33','Couples Qualification','6-Dance Junior 1+2','COUPLE',12,15,'W T Q S Cha J',60,33),
  ('tpl-34','Couples Qualification','8-Dance Juvenile 1+2','COUPLE',8,11,'W T V Q S Cha R J',60,34),
  ('tpl-35','Couples Qualification','8-Dance Junior 1+2','COUPLE',12,15,'W T V Q S Cha R J',60,35),
  ('tpl-36','Couples','Junior 1+2 St + Lt','COUPLE',12,15,'W T V F Q S Cha R Pd J',60,36),
  ('tpl-37','Couples','Rising Stars Lt','COUPLE',NULL,NULL,'S Cha R J',60,37),
  ('tpl-38','Couples','Youth Standard','COUPLE',16,18,'W T V F Q',60,38),
  ('tpl-39','Couples','Youth Latin','COUPLE',16,18,'S Cha R Pd J',60,39),
  ('tpl-40','Couples','Adult Latin','COUPLE',19,NULL,'S Cha R Pd J',60,40),
  ('tpl-41','Pro-Am','Pro-Am Samba','PROAM',NULL,NULL,'S',40,41),
  ('tpl-42','Pro-Am','Pro-Am Cha','PROAM',NULL,NULL,'Cha',40,42),
  ('tpl-43','Pro-Am','Pro-Am Rumba','PROAM',NULL,NULL,'R',40,43),
  ('tpl-44','Pro-Am','Pro-Am Jive','PROAM',NULL,NULL,'J',40,44),
  ('tpl-45','Pro-Am','Pro-Am Latin','PROAM',NULL,NULL,'S Cha R Pd J',100,45),
  ('tpl-46','Stage Dance','Contemporary - Solo Mini Kids','SOLO',5,8,'',80,46),
  ('tpl-47','Stage Dance','Contemporary - Solo Kids','SOLO',9,11,'',80,47),
  ('tpl-48','Stage Dance','Contemporary - Solo Junior','SOLO',12,14,'',80,48),
  ('tpl-49','Stage Dance','Contemporary - Solo Youth','SOLO',15,18,'',80,49),
  ('tpl-50','Stage Dance','Contemporary - Duets Junior','DUO',12,14,'',100,50),
  ('tpl-51','Stage Dance','Lyrical - Solo Mini Kids','SOLO',5,8,'',80,51),
  ('tpl-52','Stage Dance','Lyrical - Solo Kids','SOLO',9,11,'',80,52),
  ('tpl-53','Stage Dance','Lyrical - Solo Junior','SOLO',12,14,'',80,53),
  ('tpl-54','Stage Dance','Lyrical - Solo Youth','SOLO',15,18,'',80,54),
  ('tpl-55','Stage Dance','Improvisation - Solo Mini Kids','SOLO',5,8,'',60,55),
  ('tpl-56','Stage Dance','Improvisation - Solo Kids','SOLO',9,11,'',60,56),
  ('tpl-57','Stage Dance','Improvisation - Solo Junior','SOLO',12,14,'',60,57),
  ('tpl-58','Stage Dance','Improvisation - Solo Youth','SOLO',15,18,'',60,58)
ON CONFLICT ("id") DO NOTHING;
