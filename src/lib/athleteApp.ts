import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";

// Signed-in athlete for the "GNDSF Athletes" app. Staff / club accounts have no
// athlete profile, so they are sent back to the app's sign-in with a notice.
export async function requireAthleteApp() {
  const session = await auth();
  const u = session?.user as { id?: string; role?: string; athleteId?: string | null } | undefined;
  if (!u?.id) redirect("/athlete/login");
  if (u.role !== "ATHLETE" || !u.athleteId) redirect("/athlete/login?error=role");
  return { userId: u.id, athleteId: u.athleteId };
}

export async function loadMe() {
  const { athleteId, userId } = await requireAthleteApp();
  const athlete = await db.athlete.findUniqueOrThrow({
    where: { id: athleteId },
    include: {
      clubMemberships: { where: { endDate: null }, include: { club: true } },
      asLeader: { where: { endDate: null }, include: { follower: true } },
      asFollower: { where: { endDate: null }, include: { leader: true } },
    },
  });
  const club = athlete.clubMemberships[0]?.club ?? null;
  const partner = athlete.asLeader[0]?.follower ?? athlete.asFollower[0]?.leader ?? null;
  return { userId, athlete, club, partner };
}

export const fmtPoints = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// ── calendar for the app ──
// The public calendar mixes sport competitions with federation events (the national congress,
// general assemblies). An athlete's "competitions" list must contain only real competitions.
export const isFederationEvent = (title: string) => /კონგრეს|საერთო კრებ|congress|general assembly/i.test(title);

export type AppEvent = { id: string; title: string; titleEn: string | null; city: string; date: Date; isIntl: boolean };

export async function loadUpcoming(): Promise<{ competitions: AppEvent[]; federation: AppEvent[] }> {
  const since = new Date(Date.now() - 864e5);
  const [manual, comps] = await Promise.all([
    db.calendarEvent.findMany({ where: { date: { gte: since } } }),
    db.competition.findMany({ where: { startDate: { gte: since }, isPublished: true } }),
  ]);
  const fromComps: AppEvent[] = comps.map((c) => ({ id: c.id, title: c.name, titleEn: c.nameEn, city: c.city, date: c.startDate, isIntl: c.type === "INTERNATIONAL" }));
  const seen = new Set(fromComps.map((c) => c.title.toLowerCase()));
  // same day + same city as a competition = the same tournament
  const dayCity = new Set(fromComps.map((c) => `${c.date.toISOString().slice(0, 10)}|${(c.city ?? "").trim()}`));
  const all = [...fromComps, ...manual.filter((e) => !seen.has(e.title.toLowerCase()) && !dayCity.has(`${e.date.toISOString().slice(0, 10)}|${(e.city ?? "").trim()}`)).map((e) => ({ id: e.id, title: e.title, titleEn: e.titleEn, city: e.city, date: e.date, isIntl: e.isIntl }))]
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  return { competitions: all.filter((e) => !isFederationEvent(e.title)), federation: all.filter((e) => isFederationEvent(e.title)) };
}

export function daysUntil(d: Date) {
  const a = new Date(); a.setHours(0, 0, 0, 0);
  const b = new Date(d); b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 864e5);
}
