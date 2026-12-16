import { createHmac } from "node:crypto";
import { db } from "@/lib/db";
import { clubName as clubNameOf } from "@/lib/clubName";
import { collectedOf, currencySign, entryName } from "@/lib/tournament";

// ── Share links for parents ──
// /t/<registrationId>.<sig>: one signed link per athlete (or couple) and
// tournament; it opens without signing in and shows only that entry.
const secret = () => process.env.AUTH_SECRET || "gndsf-share";
const sig = (id: string) => createHmac("sha256", secret()).update(`share:${id}`).digest("base64url").slice(0, 10);
export const shareCode = (registrationId: string) => `${registrationId}.${sig(registrationId)}`;
export function verifyShare(code: string): string | null {
  const [id, s] = code.split(".");
  return id && s && s === sig(id) ? id : null;
}
// /t/s/<competitionId>_<clubId>.<sig>: the whole studio's schedule.
export const clubShareCode = (competitionId: string, clubId: string) => `${competitionId}_${clubId}.${sig(`club:${competitionId}_${clubId}`)}`;
export function verifyClubShare(code: string): { competitionId: string; clubId: string } | null {
  const [body, s] = code.split(".");
  if (!body || !s || s !== sig(`club:${body}`)) return null;
  const [competitionId, clubId] = body.split("_");
  return competitionId && clubId ? { competitionId, clubId } : null;
}

const fmtDay = (d: Date, opts: Intl.DateTimeFormatOptions, lang: "ka" | "en" = "ka") => new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ka-GE", { ...opts, timeZone: "UTC" }).format(d);
export const dayLong = (d: Date, lang: "ka" | "en" = "ka") => fmtDay(d, { weekday: "long", day: "numeric", month: "long" }, lang);
export const dayShort = (d: Date, lang: "ka" | "en" = "ka") => fmtDay(d, { day: "numeric", month: "long" }, lang);

type Reg = Awaited<ReturnType<typeof loadRegs>>[number];
function loadRegs(where: { competitionId: string; clubId?: string; athleteId?: string | null; partnerId?: string | null }) {
  return db.compRegistration.findMany({
    where,
    include: { athlete: true, partner: true, category: true },
    orderBy: [{ category: { number: "asc" } }],
  });
}

export type ScheduleRow = { id: string; day: Date | null; time: string | null; catNo: number; catName: string; dances: string; start: number | null; personKey: string; name: string; place: number | null; placeTo: number | null; published: boolean };
const personKey = (r: { id: string; athleteId: string | null; partnerId: string | null; guestName: string | null }) => (r.athleteId ? `${r.athleteId}|${r.partnerId ?? ""}` : `g:${r.guestName ?? r.id}`);
const sortRows = (a: ScheduleRow, b: ScheduleRow) =>
  (a.day?.getTime() ?? Infinity) - (b.day?.getTime() ?? Infinity) || (a.time ?? "99").localeCompare(b.time ?? "99") || a.catNo - b.catNo;

function toRow(r: Reg): ScheduleRow {
  return {
    id: r.id,
    day: r.category.day,
    time: r.category.startTime,
    catNo: r.category.number,
    catName: r.category.name,
    dances: r.category.dances,
    start: r.startNumber,
    personKey: personKey(r),
    name: entryName(r),
    place: r.place,
    placeTo: r.placeTo,
    published: r.category.resultsPublished,
  };
}

// Plain-text schedule for one person (or the whole club), ready for WhatsApp.
export function scheduleText(comp: { name: string; city: string; venue: string | null }, rows: ScheduleRow[], url?: string) {
  const lines = [comp.name, [comp.city, comp.venue].filter(Boolean).join(", "), ""];
  const people = [...new Set(rows.map((r) => r.personKey))];
  for (const k of people) {
    const mine = rows.filter((r) => r.personKey === k).sort(sortRows);
    const start = mine.find((r) => r.start)?.start;
    lines.push(`${mine[0].name}${start ? ` — სასტარტო №${start}` : ""}`);
    let lastDay = "";
    for (const r of mine) {
      const d = r.day ? dayLong(r.day) : "დღე ჯერ არ არის";
      if (d !== lastDay) {
        lines.push("", d);
        lastDay = d;
      }
      lines.push(`${r.time ?? "--:--"} — ${r.catName}`);
    }
    lines.push("");
  }
  lines.push("გთხოვთ მოხვიდეთ დაწყებამდე 1 საათით ადრე.");
  if (url) lines.push(url);
  return lines.join("\n");
}

// Tournaments this club is in: from registration until a week after the end.
export async function loadClubTournaments(clubId: string, origin: string) {
  const since = new Date(Date.now() - 7 * 86400000);
  const comps = await db.competition.findMany({
    where: { registrations: { some: { clubId } }, OR: [{ endDate: { gte: since } }, { endDate: null, startDate: { gte: since } }] },
    orderBy: { startDate: "asc" },
    take: 2,
  });
  return Promise.all(comps.map((comp) => buildClubTournament(comp, clubId, origin)));
}

export async function loadClubTournament(competitionId: string, clubId: string, origin: string) {
  const comp = await db.competition.findUnique({ where: { id: competitionId } });
  return comp ? buildClubTournament(comp, clubId, origin) : null;
}

type Comp = NonNullable<Awaited<ReturnType<typeof db.competition.findUnique>>>;
async function buildClubTournament(comp: Comp, clubId: string, origin: string) {
  const regs = await loadRegs({ competitionId: comp.id, clubId });
  const payments = await db.compPayment.findMany({ where: { competitionId: comp.id, clubId } });
  const rows = regs.map(toRow).sort(sortRows);
  const total = regs.reduce((s, r) => s + (r.fee ?? 0), 0);
  const collected = regs.reduce((s, r) => s + collectedOf(r), 0);
  const received = payments.reduce((s, p) => s + p.amount, 0);
  const people = [...new Set(rows.map((r) => r.personKey))].map((k) => {
    const mine = regs.filter((r) => personKey(r) === k);
    const first = mine[0];
    const url = `${origin}/t/${shareCode(first.id)}`;
    const pr = rows.filter((r) => r.personKey === k);
    return {
      key: k,
      name: entryName(first),
      count: mine.length,
      fee: mine.reduce((s, r) => s + (r.fee ?? 0), 0),
      paid: mine.every((r) => collectedOf(r) >= (r.fee ?? 0)),
      url,
      text: scheduleText(comp, pr, url),
    };
  });
  const club = await db.club.findUnique({ where: { id: clubId }, select: { name: true, nameEn: true, nameLang: true } });
  const clubUrl = `${origin}/t/s/${clubShareCode(comp.id, clubId)}`;
  const clubText = [comp.name, `${clubNameOf(club)} — სტუდიის გრაფიკი`, `${people.length} მონაწილე · ${rows.length} გამოსვლა`, "", clubUrl].join("\n");
  const end = comp.endDate ?? comp.startDate;
  const daysLeft = Math.ceil((comp.startDate.getTime() - Date.now()) / 86400000);
  return {
    comp,
    cur: currencySign(comp.currency),
    rows,
    people,
    total,
    collected,
    received,
    due: total - received,
    daysLeft,
    finished: end.getTime() + 86400000 < Date.now(),
    clubName: clubNameOf(club),
    clubUrl,
    clubText,
    results: rows.filter((r) => r.published && r.place),
  };
}

export type ClubTournament = Awaited<ReturnType<typeof loadClubTournaments>>[number];

// Money in (fees athletes brought) and out (paid to organizers), newest first.
export async function loadClubLedger(clubId: string, limit?: number, lang: "ka" | "en" = "ka") {
  const [regs, pays] = await Promise.all([
    db.compRegistration.findMany({
      where: { clubId, OR: [{ paid: true }, { partnerPaid: true }] },
      include: { athlete: true, partner: true, competition: { select: { name: true, nameEn: true, currency: true } } },
    }),
    db.compPayment.findMany({ where: { clubId }, include: { competition: { select: { name: true, nameEn: true, currency: true } } } }),
  ]);
  type Item = { key: string; at: Date; label: string; comp: string; amount: number; cur: string; dir: "in" | "out"; note?: string };
  const groups = new Map<string, Item>();
  const add = (compId: string, who: string, label: string, at: Date, amount: number, comp: string, cur: string) => {
    const key = `${compId}|${who}|${at.toISOString().slice(0, 10)}`;
    const g = groups.get(key);
    if (g) g.amount += amount;
    else groups.set(key, { key, at, label, comp, amount, cur, dir: "in" });
  };
  const nm = (a: { firstName: string; lastName: string } | null) => (a ? `${a.firstName} ${a.lastName}` : "");
  for (const r of regs) {
    const fee = r.fee ?? 0;
    const cur = currencySign(r.competition.currency);
    const half = r.partnerId ? fee / 2 : fee;
    if (r.paid) add(r.competitionId, r.athleteId ?? r.id, r.partnerId ? nm(r.athlete) : entryName(r), r.paidAt ?? r.createdAt, half, (lang === "en" && r.competition.nameEn) || r.competition.name, cur);
    if (r.partnerId && r.partnerPaid) add(r.competitionId, r.partnerId, nm(r.partner), r.partnerPaidAt ?? r.createdAt, half, (lang === "en" && r.competition.nameEn) || r.competition.name, cur);
  }
  const items: Item[] = [
    ...groups.values(),
    ...pays.map((p) => ({
      key: p.id,
      at: p.paidAt,
      label: lang === "en" ? `To organizer · ${p.method === "TRANSFER" ? "Bank transfer" : "Cash"}` : `ორგანიზატორს · ${p.method === "TRANSFER" ? "გადარიცხვა" : "ნაღდი"}`,
      comp: (lang === "en" && p.competition.nameEn) || p.competition.name,
      amount: p.amount,
      cur: currencySign(p.competition.currency),
      dir: "out" as const,
      note: p.note ?? undefined,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  return limit ? items.slice(0, limit) : items;
}
export type LedgerItem = Awaited<ReturnType<typeof loadClubLedger>>[number];

// Public studio schedule (for /t/s/<code>): every entry of one club, with a
// personal link for each athlete.
export async function loadClubSchedule(competitionId: string, clubId: string, origin: string) {
  const [comp, club, regs] = await Promise.all([
    db.competition.findUnique({ where: { id: competitionId } }),
    db.club.findUnique({ where: { id: clubId }, select: { name: true, nameEn: true, nameLang: true, logoUrl: true } }),
    loadRegs({ competitionId, clubId }),
  ]);
  if (!comp || !club || !regs.length) return null;
  const rows = regs.map(toRow).sort(sortRows);
  const firstOf = new Map<string, string>();
  for (const r of regs) if (!firstOf.has(personKey(r))) firstOf.set(personKey(r), r.id);
  const links = Object.fromEntries([...firstOf].map(([k, id]) => [k, `${origin}/t/${shareCode(id)}`]));
  return { comp, club, rows, links, people: firstOf.size };
}

// An athlete's own upcoming tournament schedule (as athlete or as partner).
export async function loadAthleteSchedule(athleteId: string) {
  const since = new Date(Date.now() - 2 * 86400000);
  const regs = await db.compRegistration.findMany({
    where: {
      OR: [{ athleteId }, { partnerId: athleteId }],
      competition: { OR: [{ endDate: { gte: since } }, { endDate: null, startDate: { gte: since } }] },
    },
    include: { athlete: true, partner: true, category: true, competition: true },
  });
  const comps = [...new Map(regs.map((r) => [r.competitionId, r.competition])).values()].sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  return comps.map((comp) => {
    const mine = regs.filter((r) => r.competitionId === comp.id);
    const rows = mine.map(toRow).sort(sortRows);
    return {
      comp,
      rows,
      start: rows.find((r) => r.start)?.start ?? null,
      link: `/t/${shareCode(mine[0].id)}`,
    };
  });
}
