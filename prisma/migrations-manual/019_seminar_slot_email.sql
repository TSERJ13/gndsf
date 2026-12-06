-- Confirmation e-mail address of whoever booked a private-lesson slot (mandatory on the form).
ALTER TABLE "SeminarSlot" ADD COLUMN IF NOT EXISTS "email" TEXT;
