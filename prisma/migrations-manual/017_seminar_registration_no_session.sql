-- One registration per person: a seminar registration no longer needs a session.
ALTER TABLE "SeminarRegistration" ALTER COLUMN "sessionId" DROP NOT NULL;
