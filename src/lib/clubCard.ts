import { dayLong, dayShort, type ClubTournament } from "@/lib/clubTournament";
import type { CardData } from "@/components/portal/ClubTournamentCard";

// Serializable view of a club tournament for the client components.
export function toCardData(x: ClubTournament, lang: "ka" | "en" = "ka"): CardData {
  const row = (r: (typeof x.rows)[number]) => ({
    id: r.id,
    day: r.day ? r.day.toISOString() : null,
    dayLabel: r.day ? dayLong(r.day, lang) : lang === "en" ? "Day not set yet" : "დღე ჯერ არ არის",
    time: r.time,
    catName: r.catName,
    start: r.start,
    personKey: r.personKey,
    name: r.name,
    place: r.place ? (r.placeTo ? `${r.place}-${r.placeTo}` : String(r.place)) : null,
  });
  const s = x.comp.startDate;
  const e = x.comp.endDate && x.comp.endDate.getTime() !== s.getTime() ? x.comp.endDate : null;
  const ds = (d: Date) => dayShort(d, lang);
  const when = e ? (e.getUTCMonth() === s.getUTCMonth() ? (lang === "en" ? `${s.getUTCDate()}–${ds(e)}` : `${s.getUTCDate()}–${ds(e)}`) : `${ds(s)} – ${ds(e)}`) : ds(s);
  return {
    id: x.comp.id,
    name: (lang === "en" && x.comp.nameEn) || x.comp.name,
    when,
    where: [x.comp.city && lang === "en" ? ({ "თბილისი": "Tbilisi", "ბათუმი": "Batumi", "ქუთაისი": "Kutaisi", "რუსთავი": "Rustavi" } as Record<string, string>)[x.comp.city] ?? x.comp.city : x.comp.city, x.comp.venue].filter(Boolean).join(", "),
    daysLeft: x.daysLeft,
    finished: x.finished,
    cur: x.cur,
    total: x.total,
    collected: x.collected,
    due: x.due,
    regCount: x.rows.length,
    rows: x.rows.map(row),
    people: x.people.map((p) => ({ key: p.key, name: p.name, count: p.count, fee: p.fee, paid: p.paid, text: p.text, url: p.url, start: x.rows.find((r) => r.personKey === p.key && r.start)?.start ?? null })),
    results: x.results.map(row),
    clubName: x.clubName,
    clubUrl: x.clubUrl,
    clubText: x.clubText,
  };
}
