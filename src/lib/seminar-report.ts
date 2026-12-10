import { db } from "@/lib/db";
import { dayKey } from "@/lib/seminars";
import { addAmount, groupCurrencies, type Amounts } from "@/lib/currency";
import type { SeminarParticipantRole, SeminarRegStatus, SeminarRequestStatus } from "@prisma/client";

export const ROLES: SeminarParticipantRole[] = ["ATHLETE", "COACH", "SEMINAR_JUDGE", "JUDGE"];

const norm = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, " ").trim().toLowerCase();
export const personKey = (name: string, club: string | null | undefined) => `${norm(name)}|${norm(club)}`;

export type Person = {
  key: string;
  name: string;
  club: string;
  phone: string;
  roles: Set<SeminarParticipantRole>;
  email: string;
  // judges' exam category (1–3) — highest/any entered, null when not a judge
  exam: number | null;
  regs: { id: string; status: SeminarRegStatus; role: SeminarParticipantRole; createdAt: Date }[];
  slots: { id: string; startsAt: Date; endsAt: Date; coach: string }[];
  requests: number;
  amount: number; // sum of all currencies — only meaningful when single-currency; use amounts
  amounts: Amounts; // owed by this person per currency (registrations + individual requests)
  firstSeen: Date;
};

export type Studio = {
  key: string;
  name: string;
  people: Person[];
  byRole: Record<SeminarParticipantRole, number>;
  regs: number;
  slots: number;
  amount: number;
  amounts: Amounts;
};

export async function loadReport(id: string) {
  const s = await db.seminar.findUnique({
    where: { id },
    include: {
      coaches: { orderBy: { sortOrder: "asc" } },
      registrations: { orderBy: [{ createdAt: "asc" }] },
      requests: { include: { coach: true, lessonSlots: { include: { coach: true, hall: true }, orderBy: { startsAt: "asc" } } }, orderBy: [{ createdAt: "asc" }] },
      halls: { orderBy: { sortOrder: "asc" } },
      slots: { include: { coach: true }, orderBy: [{ startsAt: "asc" }] },
    },
  });
  if (!s) return null;

  // ── people (unique by name + studio) ─────────────────────────
  const people = new Map<string, Person>();
  const ensure = (name: string, club: string | null, phone: string | null, at: Date, email?: string | null) => {
    const key = personKey(name, club);
    let p = people.get(key);
    if (!p) {
      p = { key, name: name.trim(), club: (club ?? "").trim(), phone: phone ?? "", email: email ?? "", exam: null, roles: new Set(), regs: [], slots: [], requests: 0, amount: 0, amounts: {}, firstSeen: at };
      people.set(key, p);
    }
    if (!p.phone && phone) p.phone = phone;
    if (!p.email && email) p.email = email;
    if (at < p.firstSeen) p.firstSeen = at;
    return p;
  };
  // ── prices ───────────────────────────────────────────────────
  type ItemKey = "ATHLETE" | "COACH" | "JUDGE" | "EXAM3" | "EXAM2" | "EXAM1" | "INDIVIDUAL";
  const unit: Record<ItemKey, number> = {
    ATHLETE: s.priceAthlete ?? 0, COACH: s.priceCoach ?? 0, JUDGE: s.priceJudge ?? 0,
    EXAM3: s.priceExam3 ?? 0, EXAM2: s.priceExam2 ?? 0, EXAM1: s.priceExam1 ?? 0,
    INDIVIDUAL: s.priceIndividual ?? 0,
  };
  const gc = groupCurrencies(s);
  const CUR_OF: Record<ItemKey, string> = { ATHLETE: gc.reg, COACH: gc.reg, JUDGE: gc.reg, EXAM3: gc.exam, EXAM2: gc.exam, EXAM1: gc.exam, INDIVIDUAL: gc.individual };
  const itemOf = (role: SeminarParticipantRole, exam: number | null): ItemKey =>
    role === "ATHLETE" ? "ATHLETE" : role === "COACH" ? "COACH" : role === "SEMINAR_JUDGE" ? "JUDGE" : exam === 3 ? "EXAM3" : exam === 2 ? "EXAM2" : "EXAM1";
  const items: Record<ItemKey, { count: number; amount: number; paid: number }> = {
    ATHLETE: { count: 0, amount: 0, paid: 0 }, COACH: { count: 0, amount: 0, paid: 0 }, JUDGE: { count: 0, amount: 0, paid: 0 },
    EXAM3: { count: 0, amount: 0, paid: 0 }, EXAM2: { count: 0, amount: 0, paid: 0 }, EXAM1: { count: 0, amount: 0, paid: 0 },
    INDIVIDUAL: { count: 0, amount: 0, paid: 0 },
  };
  const studioAmount = new Map<string, number>();
  const studioAmounts = new Map<string, Amounts>();
  const byLecturer = new Map<string, { name: string; lessons: number; amount: number; unit: number }>();
  const addMoney = (key: ItemKey, n: number, club: string | null, confirmed: boolean, person: Person, unitOverride?: number) => {
    const amt = (unitOverride ?? unit[key]) * n;
    items[key].count += n;
    items[key].amount += amt;
    if (confirmed) items[key].paid += amt;
    person.amount += amt;
    addAmount(person.amounts, CUR_OF[key], amt);
    const sk = norm(club) || "—";
    studioAmount.set(sk, (studioAmount.get(sk) ?? 0) + amt);
    const sa = studioAmounts.get(sk) ?? {};
    addAmount(sa, CUR_OF[key], amt);
    studioAmounts.set(sk, sa);
  };

  for (const r of s.registrations) {
    const p = ensure(r.fullName, r.clubName, r.phone, r.createdAt, r.email);
    if (r.role === "JUDGE" && r.examCategory) p.exam = r.examCategory;
    if (r.status !== "CANCELLED") addMoney(itemOf(r.role, r.examCategory), 1, r.clubName, r.status === "CONFIRMED", p);
    p.roles.add(r.role);
    for (const x of r.extraRoles ?? []) p.roles.add(x);
    p.regs.push({ id: r.id, status: r.status, role: r.role, createdAt: r.createdAt });
  }
  for (const x of s.slots) {
    if (!x.bookedAt || !x.fullName) continue;
    const p = ensure(x.fullName, x.clubName, x.phone, x.bookedAt);
    p.slots.push({ id: x.id, startsAt: x.startsAt, endsAt: x.endsAt, coach: x.coach.name });
  }
  for (const q of s.requests) {
    if (!q.fullName) continue;
    const p = ensure(q.fullName, q.clubName, q.contactPhone, q.createdAt, q.email);
    p.requests++;
    if (q.status !== "DECLINED" && q.status !== "CANCELLED") {
      const n = Math.max(1, q.lessons ?? 1);
      // every lesson is priced by its own lecturer (falls back to the request's lecturer, then the default)
      for (let i = 0; i < n; i++) {
        const c = q.lessonSlots[i]?.coach ?? q.coach;
        const u = c?.priceIndividual ?? unit.INDIVIDUAL;
        addMoney("INDIVIDUAL", 1, q.clubName, q.status === "SCHEDULED", p, u);
        const lk = c?.id ?? "—";
        const le = byLecturer.get(lk) ?? { name: c?.name ?? "ლექტორი არ არის მითითებული", lessons: 0, amount: 0, unit: u };
        le.lessons += 1; le.amount += u;
        byLecturer.set(lk, le);
      }
    }
  }
  const peopleList = [...people.values()].sort((a, b) => a.name.localeCompare(b.name, "ka"));

  // ── studios ──────────────────────────────────────────────────
  const studioMap = new Map<string, { names: Map<string, number>; people: Person[] }>();
  for (const p of peopleList) {
    const k = norm(p.club) || "—";
    const e: { names: Map<string, number>; people: Person[] } = studioMap.get(k) ?? { names: new Map<string, number>(), people: [] };
    e.names.set(p.club || "კლუბის გარეშე", (e.names.get(p.club || "კლუბის გარეშე") ?? 0) + 1);
    e.people.push(p);
    studioMap.set(k, e);
  }
  const studios: Studio[] = [...studioMap.entries()]
    .map(([key, e]) => {
      const name = [...e.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
      const byRole = { ATHLETE: 0, COACH: 0, JUDGE: 0, SEMINAR_JUDGE: 0 } as Record<SeminarParticipantRole, number>;
      for (const p of e.people) for (const r of p.roles) byRole[r]++;
      return {
        key, name, people: e.people, byRole,
        regs: e.people.reduce((n, p) => n + p.regs.length, 0),
        slots: e.people.reduce((n, p) => n + p.slots.length, 0),
        amount: studioAmount.get(key) ?? 0,
        amounts: studioAmounts.get(key) ?? {},
      };
    })
    .sort((a, b) => b.people.length - a.people.length || a.name.localeCompare(b.name, "ka"));

  const ITEM_LABELS: Record<ItemKey, string> = {
    ATHLETE: "ათლეტის რეგისტრაცია", COACH: "მწვრთნელის რეგისტრაცია", JUDGE: "მსაჯის რეგისტრაცია",
    EXAM3: "გამოცდა — 3 კატეგორია", EXAM2: "გამოცდა — 2 კატეგორია", EXAM1: "გამოცდა — 1 კატეგორია",
    INDIVIDUAL: "ინდივიდუალური გაკვეთილი",
  };
  const financeItems = (Object.keys(items) as ItemKey[]).map((k) => ({ key: k, label: ITEM_LABELS[k], unit: unit[k], currency: CUR_OF[k], ...items[k] }));
  const byCurrency: { currency: string; total: number; paid: number }[] = [];
  for (const x of financeItems) {
    if (!x.amount && !x.paid) continue;
    let e = byCurrency.find((b) => b.currency === x.currency);
    if (!e) byCurrency.push((e = { currency: x.currency, total: 0, paid: 0 }));
    e.total += x.amount;
    e.paid += x.paid;
  }
  const finance = {
    items: financeItems,
    byCurrency,
    individualCurrency: gc.individual,
    total: financeItems.reduce((n, x) => n + x.amount, 0),
    paid: financeItems.reduce((n, x) => n + x.paid, 0),
    priced: Object.values(unit).some((v) => v > 0) || s.coaches.some((c) => (c.priceIndividual ?? 0) > 0),
    byLecturer: [...byLecturer.values()].sort((a, b) => b.amount - a.amount),
  };

  // ── counters ────────────────────────────────────────────────
  const byRole = { ATHLETE: 0, COACH: 0, JUDGE: 0, SEMINAR_JUDGE: 0 } as Record<SeminarParticipantRole, number>;
  for (const p of peopleList) for (const r of p.roles) byRole[r]++;
  const status = { CONFIRMED: 0, PENDING: 0, WAITLIST: 0, CANCELLED: 0 } as Record<SeminarRegStatus, number>;
  for (const r of s.registrations) status[r.status]++;

  const examByCategory: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
  for (const r of s.registrations) {
    if (r.role === "JUDGE" && r.status !== "CANCELLED" && r.examCategory) examByCategory[r.examCategory] = (examByCategory[r.examCategory] ?? 0) + 1;
  }
  const requestsByStatus = { PENDING: 0, SCHEDULED: 0, DECLINED: 0, CANCELLED: 0 } as Record<SeminarRequestStatus, number>;
  for (const q of s.requests) requestsByStatus[q.status]++;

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
  for (const q of s.requests) {
    const k = dayKey(q.createdAt);
    const e = tl.get(k) ?? { regs: 0, slots: 0 };
    e.slots++;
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

  return {
    seminar: s,
    people: peopleList,
    studios,
    coachSlots,
    timeline,
    finance,
    totals: {
      people: peopleList.length,
      byRole,
      studios: studios.filter((x) => x.key !== "—").length,
      regs: s.registrations.length,
      status,
      slotsTotal: s.slots.length,
      slotsBooked,
      examByCategory,
      requests: s.requests.length,
      requestsByStatus,
    },
  };
}

export type Report = NonNullable<Awaited<ReturnType<typeof loadReport>>>;
