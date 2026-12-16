import { notFound } from "next/navigation";
import { clubName } from "@/lib/clubName";
import ShareLink from "@/components/ShareLink";
import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { dayLong, loadClubSchedule, verifyClubShare } from "@/lib/clubTournament";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

// A studio's whole schedule for one tournament, from a signed link the club
// shared with its parents. Each name opens that athlete's own page.
async function load(code: string) {
  const v = verifyClubShare(code);
  return v ? loadClubSchedule(v.competitionId, v.clubId, "") : null;
}

export async function generateMetadata(props: { params: Promise<{ code: string }> }) {
  const d = await load((await props.params).code);
  if (!d) return { title: "GNDSF" };
  const t = await getT();
  const title = `${clubName(d.club)} · ${t("გრაფიკი")}`;
  return { title, description: d.comp.name, robots: { index: false }, openGraph: { title, description: d.comp.name, siteName: "GNDSF.GE" } };
}

export default async function StudioSchedule(props: { params: Promise<{ code: string }> }) {
  const d = await load((await props.params).code);
  if (!d) notFound();
  const t = await getT();
  const { comp, club, rows, links, people } = d;
  const label = (r: (typeof rows)[number]) => (r.day ? dayLong(r.day, t.lang) : t("დღე ჯერ არ არის"));
  const days = [...new Set(rows.map(label))];
  const place = [comp.venue, comp.city].filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-xl px-4 pb-28 pt-6">
      <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-[#8B1E0F] to-[#5c1209] px-5 py-5 text-white">
          <div className="text-[11px] font-bold uppercase tracking-[0.15em] text-white/70">{comp.name}</div>
          <h1 className="mt-1 text-[22px] font-bold leading-tight">{clubName(club)}</h1>
          <div className="mt-0.5 text-[13px] text-white/80">{t("სტუდიის გრაფიკი")} · {people} {t("მონაწილე")} · {rows.length} {t("გამოსვლა")}</div>
        </div>
        {days.map((day) => (
          <div key={day}>
            <div className="bg-neutral-50 px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-neutral-500">{day}</div>
            {rows.filter((r) => label(r) === day).map((r) => (
              <Link key={r.id} href={links[r.personKey]} className="flex items-center gap-3 border-t border-neutral-100 px-5 py-3 active:bg-neutral-50">
                <span className={`w-[54px] shrink-0 rounded-lg py-1 text-center text-[14px] font-bold tabular-nums ${r.time ? "bg-[#8B1E0F]/[0.08] text-[#8B1E0F]" : "bg-neutral-100 text-neutral-400"}`}>{r.time ?? "—"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-neutral-900">{r.name}</span>
                  <span className="block truncate text-[12px] text-neutral-500">{r.catName}</span>
                </span>
                {r.start ? <span className="shrink-0 rounded-md bg-neutral-900 px-2 py-0.5 text-[12px] font-bold tabular-nums text-white">{r.start}</span> : null}
                <ChevronRight size={16} className="shrink-0 text-neutral-300" />
              </Link>
            ))}
          </div>
        ))}
        {place && (
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 border-t border-neutral-100 bg-neutral-50 px-5 py-3.5">
            <MapPin size={18} className="shrink-0 text-[#8B1E0F]" />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-neutral-900">{place}</span>
              <span className="block text-[12px] text-neutral-500">{t("რუკაზე გახსნა")} →</span>
            </span>
          </a>
        )}
      </div>
      <ShareLink title={`${comp.name} · ${clubName(club)}`} />
      <p className="mt-4 text-center text-[12px] text-neutral-500">{t("დააჭირე სახელს, რომ ნახო მხოლოდ მისი გრაფიკი.")} {t("გთხოვთ მოხვიდეთ დაწყებამდე 1 საათით ადრე.")}</p>
    </div>
  );
}
