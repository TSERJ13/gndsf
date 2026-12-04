import { db } from "@/lib/db";
import { dayKey } from "@/lib/seminars";
import type { SeminarParticipantRole, SeminarRegStatus } from "@prisma/client";

export const ROLES: SeminarParticipantRole[] = ["ATHLETE", "COACH", "JUDGE"];

const norm = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, " ").trim().toLowerCase();
export const personKey = (name: string, club: string | null | undefined) => `${norm(name)}|${norm(club)}`;

export type Person = {
  key: string;
  name: string;
  club: string;
  phone: string;
  roles: Set<SeminarParticipantRole>;
  regs: { id: string; sessionId: string; sessionTitle: string; startsAt: Date; status: SeminarRegStatus; role: SeminarParticipantRole }[];
  slots: { id: string; startsAt: Date; endsAt: Date; coach: string }[];
  firstSeen: Date;
};

export type Studio = {
  key: string;
  name: string;
  people: Person[];
  byRole: Record<SeminarParticipantRole, number>;
  regs: number;
  slots: number;
};

export async function loadReport(id: string) {
  const s = await db.seminar.findUnique({
    where: { id },
    include: {
      coaches: { orderBy: { sortOrder: "asc" } },
      sessions: { include: { coach: true }, orderBy: { startsAt: "asc" } },
      registrations: { include: { session: true }, orderBy: [{ createdAt: "asc" }] },
      slots: { include: { coach: true }, orderBy: [{ startsAt: "asc" }] },
    },
  });
  if (!s) return null;

  // ── people (unique by name + studio) ─────────────────────────
  const people = new Map<string, Person>();
  const ensure = (name: string, club: string | null, phone: string | null, at: Date) => {
    const key = personKey(name, club);
    let p = people.get(key);
    if (!p) {
      p = { key, name: name.trim(), club: (club ?? "").trim(), phone: phone ?? "", roles: new Set(), regs: [], slots: [], firstSeen: at };
      people.set(key, p);
    }
    if (!p.phone && phone) p.phone = phone;
    if (at < p.firstSeen) p.firstSeen = at;
    return p;
  };
  for (const r of s.registrations) {
    const p = ensure(r.fullName, r.clubName, r.phone, r.createdAt);
    p.roles.add(r.role);
    p.regs.push({ id: r.id, sessionId: r.sessionId, sessionTitle: r.session.title, startsAt: r.session.startsAt, status: r.status, role: r.role });
  }
  for (const x of s.slots) {
    if (!x.bookedAt || !x.fullName) continue;
    const p = ensure(x.fullName, x.clubName, x.phone, x.bookedAt);
    p.slots.push({ id: x.id, startsAt: x.startsAt, endsAt: x.endsAt, coach: x.coach.name });
  }
  const peopleList = [...people.values()].sort((a, b) => a.name.localeCompare(b.name, "ka"));

  // ── studios ──────────────────────────────────────────────────
  const studioMap = new Map<string, { names: Map<string, number>; people: Person[] }>();
  for (const p of peopleList) {
    const k = norm(p.club) || "—";
    const e: { names: Map<string, number>; people: Person[] } = studioMap.get(k) ?? { names: new Map<string, number>(), people: [] };
    e.names.set(p.club || "—", (e.names.get(p.club || "—") ?? 0) + 1);
    e.people.push(p);
    studioMap.set(k, e);
  }
  const studios: Studio[] = [...studioMap.entries()]
    .map(([key, e]) => {
      const name = [...e.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const byRole = { ATHLETE: 0, COACH: 0, JUDGE: 0 } as Record<SeminarParticipantRole, number>;
      for (const p of e.people) for (const r of p.roles) byRole[r]++;
      return {
        key, name, people: e.people, byRole,
        regs: e.people.reduce((n, p) => n + p.regs.length, 0),
        slots: e.people.reduce((n, p) => n + p.slots.length, 0),
      };
    })
    .sort((a, b) => b.people.length - a.people.length || a.name.localeCompare(b.name, "ka"));

  // ── counters ────────────────────────────────────────────────
  const byRole = { ATHLETE: 0, COACH: 0, JUDGE: 0 } as Record<SeminarParticipantRole, number>;
  for (const p of peopleList) for (const r of p.roles) byRole[r]++;
  const status = { CONFIRMED: 0, PENDING: 0, WAITLIST: 0, CANCELLED: 0 } as Record<SeminarRegStatus, number>;
  for (const r of s.registrations) status[r.status]++;

  const sessions = s.sessions.map((x) => {
    const regs = s.registrations.filter((r) => r.sessionId === x.id);
    const active = regs.filter((r) => r.status !== "CANCELLED" && r.status !== "WAITLIST");
    const roleCount = { ATHLETE: 0, COACH: 0, JUDGE: 0 } as Record<SeminarParticipantRole, number>;
    for (const r of active) roleCount[r.role]++;
    return {
      ...x,
      regs,
      taken: active.length,
      waitlist: regs.filter((r) => r.status === "WAITLIST").length,
      pending: regs.filter((r) => r.status === "PENDING").length,
      roleCount,
      fill: x.capacity ? Math.round((active.length / x.capacity) * 100) : null,
    };
  });

  const slotsBooked = s.slots.filter((x) => x.bookedAt).length;
  const coachSlots = s.coaches.map((c) => {
    const list = s.slots.filter((x) => x.coachId === c.id);
    return { coach: c, total: list.length, booked: list.filter((x) => x.bookedAt).length };
  });

  // registrations + bookings per day (Tbilisi) → timeline
  const tl = new Map<string, { regs: number; slots: number }>();
  for (const r of s.registrations) {
    const k = dayKey(r.createdAt);
    const e = tl.get(k) ?? { regs: 0, slots: 0 };
    e.regs++;
    tl.set(k, e);
  }
  for (const x of s.slots) {
    if (!x.bookedAt) continue;
    const k = dayKey(x.bookedAt);
    const e = tl.get(k) ?? { regs: 0, slots: 0 };
    e.slots++;
    tl.set(k, e);
  }
  const timeline = [...tl.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([day, v]) => ({ day, ...v }));

  const capacitySum = sessions.reduce((n, x) => n + (x.capacity ?? 0), 0);
  const takenSum = sessions.filter((x) => x.capacity).reduce((n, x) => n + x.taken, 0);

  return {
    seminar: s,
    people: peopleList,
    studios,
    sessions,
    coachSlots,
    timeline,
    totals: {
      people: peopleList.length,
      byRole,
      studios: studios.filter((x) => x.key !== "—").length,
      regs: s.registrations.length,
      status,
      slotsTotal: s.slots.length,
      slotsBooked,
      fill: capacitySum ? Math.round((takenSum / capacitySum) * 100) : null,
    },
  };
}

export type Report = NonNullable<Awaited<ReturnType<typeof loadReport>>>;
