import { db } from "@/lib/db";
import { registrationIsOpen } from "@/lib/tournament";

// Next events for a club's dashboard: tournaments in the system (with a link
// to their page, registration state and whether the club is in) plus the
// federation calendar, without the same event twice.
export async function loadClubUpcoming(clubId: string, take = 4, lang: "ka" | "en" = "ka") {
  const since = new Date(Date.now() - 86400000);
  const [comps, cal] = await Promise.all([
    db.competition.findMany({
      where: { startDate: { gte: since }, OR: [{ isPublished: true }, { categories: { some: {} } }] },
      include: { _count: { select: { categories: true, registrations: { where: { clubId } } } } },
      orderBy: { startDate: "asc" },
      take: 10,
    }),
    db.calendarEvent.findMany({ where: { date: { gte: since } }, orderBy: { date: "asc" }, take: 10 }),
  ]);
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  const taken = new Set(comps.map((c) => `${ymd(c.startDate)}|${c.city.trim()}`));
  const titles = new Set(comps.map((c) => c.name.toLowerCase()));
  const items = [
    ...comps.map((c) => ({
      key: c.id,
      date: c.startDate,
      title: (lang === "en" && c.nameEn) || c.name,
      city: c.city,
      href: c._count.registrations > 0 || registrationIsOpen(c) ? `/portal/tournaments/${c.id}` : `/competitions/${c.id}`,
      mine: c._count.registrations > 0,
      open: c._count.categories > 0 && registrationIsOpen(c),
    })),
    ...cal
      .filter((e) => !taken.has(`${ymd(e.date)}|${e.city.trim()}`) && !titles.has(e.title.toLowerCase()))
      .map((e) => ({ key: e.id, date: e.date, title: ((lang === "en" && e.titleEn) || e.title).replace(/\s*\([^)]*\)\s*$/, ""), city: e.city, href: e.link || "/calendar", mine: false, open: false })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const fmt = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ka-GE", { month: "short", timeZone: "UTC" });
  return items.slice(0, take).map((e) => ({
    ...e,
    day: e.date.getUTCDate(),
    month: fmt.format(e.date).replace(".", ""),
    days: Math.max(0, Math.round((Date.UTC(e.date.getUTCFullYear(), e.date.getUTCMonth(), e.date.getUTCDate()) - today.getTime()) / 86400000)),
  }));
}
