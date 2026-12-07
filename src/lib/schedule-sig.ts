import { createHash } from "node:crypto";

export type SigLesson = { startsAt: Date; endsAt: Date; coachId: string | null; hallId: string | null };

// Fingerprint of a participant's timetable; when it changes after the last e-mail, a new e-mail is due.
export const scheduleSig = (times: SigLesson[]) =>
  createHash("sha1")
    .update([...times].sort((x, y) => x.startsAt.getTime() - y.startsAt.getTime()).map((t) => `${t.startsAt.getTime()}-${t.endsAt.getTime()}-${t.coachId ?? ""}-${t.hallId ?? ""}`).join("|"))
    .digest("hex")
    .slice(0, 20);
