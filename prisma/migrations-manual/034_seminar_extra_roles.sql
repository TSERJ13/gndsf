-- A seminar participant can hold several roles (e.g. coach + judge).
ALTER TABLE "SeminarRegistration" ADD COLUMN IF NOT EXISTS "extraRoles" "SeminarParticipantRole"[] NOT NULL DEFAULT '{}';
