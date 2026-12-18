import "server-only";
import { db } from "@/lib/db";

// The archive: nothing about a person is ever lost. "Deleting" an athlete moves
// them here (hidden everywhere, history and results kept); archiving a studio
// sends its athletes to "no studio". Both can be restored from Portal → Archive.

export async function archiveAthlete(athleteId: string, userId: string) {
  const now = new Date();
  const a = await db.athlete.findUniqueOrThrow({ where: { id: athleteId }, select: { firstName: true, lastName: true, gid: true } });
  await db.$transaction([
    db.clubMembership.updateMany({ where: { athleteId, endDate: null }, data: { endDate: now } }),
    db.partnership.updateMany({ where: { endDate: null, OR: [{ leaderId: athleteId }, { followerId: athleteId }] }, data: { endDate: now } }),
    db.user.updateMany({ where: { athleteId }, data: { isActive: false } }),
    db.athlete.update({ where: { id: athleteId }, data: { isActive: false, archivedAt: now } }),
    db.auditLog.create({ data: { userId, action: "ATHLETE_ARCHIVE", entity: "Athlete", entityId: athleteId, detail: `${a.firstName} ${a.lastName} (${a.gid})` } }),
  ]);
}

// Back from the archive (or from "no studio"), optionally straight into a studio.
export async function restoreAthlete(athleteId: string, clubId: string | null, userId: string) {
  const a = await db.athlete.findUniqueOrThrow({
    where: { id: athleteId },
    select: { firstName: true, lastName: true, gid: true, clubMemberships: { where: { endDate: null }, select: { id: true } } },
  });
  const ops = [
    db.athlete.update({ where: { id: athleteId }, data: { isActive: true, archivedAt: null } }),
    db.user.updateMany({ where: { athleteId }, data: { isActive: true } }),
  ];
  if (clubId && a.clubMemberships.length === 0) {
    ops.push(db.clubMembership.create({ data: { athleteId, clubId, startDate: new Date() } }) as never);
  }
  await db.$transaction([
    ...ops,
    db.auditLog.create({ data: { userId, action: "ATHLETE_RESTORE", entity: "Athlete", entityId: athleteId, detail: `${a.firstName} ${a.lastName} (${a.gid})` } }),
  ]);
}

// Permanent delete — only from the archive, and only when the person has no
// competition history (entries/results stay forever).
export async function purgeAthlete(athleteId: string, userId: string): Promise<boolean> {
  const a = await db.athlete.findUniqueOrThrow({
    where: { id: athleteId },
    select: { firstName: true, lastName: true, gid: true, _count: { select: { soloEntries: true, rankingPoints: true, compRegistrations: true, compPartnerRegs: true, seminarRegistrations: true } } },
  });
  const partnerIds = (await db.partnership.findMany({ where: { OR: [{ leaderId: athleteId }, { followerId: athleteId }] }, select: { id: true, _count: { select: { entries: true } } } }));
  if (Object.values(a._count).some((n) => n > 0) || partnerIds.some((p) => p._count.entries > 0)) return false;
  try {
    await db.$transaction([
      db.clubMembership.deleteMany({ where: { athleteId } }),
      db.athleteDocument.deleteMany({ where: { athleteId } }),
      db.athleteEditRequest.deleteMany({ where: { athleteId } }),
      db.clubTransferRequest.deleteMany({ where: { athleteId } }),
      db.user.deleteMany({ where: { athleteId } }),
      db.partnership.deleteMany({ where: { OR: [{ leaderId: athleteId }, { followerId: athleteId }] } }),
      db.athlete.delete({ where: { id: athleteId } }),
      db.auditLog.create({ data: { userId, action: "ATHLETE_PURGE", entity: "Athlete", entityId: athleteId, detail: `${a.firstName} ${a.lastName} (${a.gid})` } }),
    ]);
    return true;
  } catch (e) {
    console.error("purgeAthlete", e);
    return false;
  }
}

// Studio with history: switched off instead of deleted; its athletes go to
// "no studio" (memberships closed, history kept) and its managers lose access.
export async function archiveClub(clubId: string, userId: string) {
  const c = await db.club.findUniqueOrThrow({ where: { id: clubId }, select: { name: true } });
  await db.$transaction([
    db.clubMembership.updateMany({ where: { clubId, endDate: null }, data: { endDate: new Date() } }),
    db.user.updateMany({ where: { clubId, role: "CLUB_MANAGER" }, data: { isActive: false } }),
    db.club.update({ where: { id: clubId }, data: { isActive: false } }),
    db.auditLog.create({ data: { userId, action: "CLUB_ARCHIVE", entity: "Club", entityId: clubId, detail: c.name } }),
  ]);
}

// Duplicate guard for new registrations: same personal number, or the same
// name + surname + birth date.
export async function findExistingAthlete(personalNumber: string, firstName: string, lastName: string, birthDate: Date) {
  const day = new Date(Date.UTC(birthDate.getUTCFullYear(), birthDate.getUTCMonth(), birthDate.getUTCDate()));
  const next = new Date(day.getTime() + 86_400_000);
  return db.athlete.findFirst({
    where: {
      OR: [
        { personalNumber },
        {
          firstName: { equals: firstName, mode: "insensitive" },
          lastName: { equals: lastName, mode: "insensitive" },
          birthDate: { gte: day, lt: next },
        },
      ],
    },
    select: { id: true, gid: true, isActive: true, clubMemberships: { where: { endDate: null }, select: { id: true } } },
  });
}
