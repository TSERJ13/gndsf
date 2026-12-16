import { notFound } from "next/navigation";
import { clubName } from "@/lib/clubName";
import ShareLink from "@/components/ShareLink";
import { MapPin, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { verifyShare, dayLong } from "@/lib/clubTournament";
import { entryName } from "@/lib/tournament";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

// A parent's view of one athlete's (or couple's) tournament schedule, from a
// signed link the club shared. No sign-in; shows only this entry.
async function load(code: string) {
  const id = verifyShare(code);
  if (!id) return null;
  const first = await db.compRegistration.findUnique({ where: { id }, include: { competition: true, club: true, athlete: true, partner: true } });
  if (!first) return null;
  const regs = await db.compRegistration.findMany({
    where: first.athleteId
      ? { competitionId: first.competitionId, athleteId: first.athleteId, partnerId: first.partnerId }
      : { id: first.id },
    include: { category: true },
  });
  regs.sort((a, b) => (a.category.day?.getTime() ?? Infinity) - (b.category.day?.getTime() ?? Infinity) || (a.category.startTime ?? "99").localeCompare(b.category.startTime ?? "99") || a.category.number - b.category.number);
  return { first, regs, comp: first.competition };
}

export async function generateMetadata(props: { params: Promise<{ code: string }> }) {
  const d = await load((await props.params).code);
  if (!d) return { title: "GNDSF" };
  const t = await getT();
  const start = d.regs.find((r) => r.startNumber)?.startNumber;
  const title = `${entryName(d.first)}${start ? ` · №${start}` : ""}`;
  return { title, description: `${d.comp.name} · ${t("გრაფიკი")}`, robots: { index: false }, openGraph: { title, description: `${d.comp.name} · ${t("გრაფიკი")}`, siteName: "GNDSF.GE" } };
}

export default async function SharePage(props: { params: Promise<{ code: string }> }) {
  const d = await load((await props.params).code);
  if (!d) notFound();
  const t = await getT();
  const { first, regs, comp } = d;
  const noDay = t("დღე ჯერ არ არის");
  const start = regs.find((r) => r.startNumber)?.startNumber;
  const days = [...new Set(regs.map((r) => (r.category.day ? dayLong(r.category.day, t.lang) : noDay)))];
  const place = [comp.venue, comp.city].filter(Boolean).join(", ");
  const results = regs.filter((r) => r.category.resultsPublished && r.place);

  return (
    <div className="mx-auto max-w-md px-4 pb-28 pt-6">
      <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-[#8B1E0F] to-[#5c1209] px-5 py-5 text-white">
          <div className="text-[11px] font-bold uppercase tracking-[0.15em] text-white/70">{comp.name}</div>
          <h1 className="mt-1 text-[22px] font-bold leading-tight">{entryName(first)}</h1>
          <div className="mt-0.5 text-[13px] text-white/80">{clubName(first.club) || first.guestClub || ""}</div>
        </div>
        {start ? (
          <div className="flex items-center gap-3 border-b border-neutral-100 px-5 py-4">
            <span className="rounded-xl bg-neutral-900 px-3 py-1 text-[30px] font-black tabular-nums leading-tight text-white">{start}</span>
            <span className="text-[13px] text-neutral-600">{t("სასტარტო ნომერი")}</span>
          </div>
        ) : null}
        {results.length > 0 && (
          <div className="border-b border-neutral-100 px-5 py-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8B1E0F]"><Trophy size={14} />{t("შედეგები")}</div>
            {results.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-1 text-[14px]">
                <span className="text-neutral-800">{r.category.name}</span>
                <span className="font-bold tabular-nums text-neutral-900">{t.lang === "en" ? `Place ${r.placeTo ? `${r.place}-${r.placeTo}` : r.place}` : `${r.placeTo ? `${r.place}-${r.placeTo}` : r.place} ადგილი`}</span>
              </div>
            ))}
          </div>
        )}
        {days.map((day) => (
          <div key={day}>
            <div className="bg-neutral-50 px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-neutral-500">{day}</div>
            {regs.filter((r) => (r.category.day ? dayLong(r.category.day, t.lang) : noDay) === day).map((r) => (
              <div key={r.id} className="flex items-center gap-4 border-t border-neutral-100 px-5 py-3">
                <span className="w-12 shrink-0 text-[16px] font-bold tabular-nums text-[#8B1E0F]">{r.category.startTime ?? "—"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-neutral-900">{r.category.name}</span>
                  <span className="block text-[12px] text-neutral-500">{r.category.dances}</span>
                </span>
              </div>
            ))}
          </div>
        ))}
        {place && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 border-t border-neutral-100 bg-neutral-50 px-5 py-3.5"
          >
            <MapPin size={18} className="shrink-0 text-[#8B1E0F]" />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-neutral-900">{place}</span>
              <span className="block text-[12px] text-neutral-500">{t("რუკაზე გახსნა")} →</span>
            </span>
          </a>
        )}
      </div>
      <ShareLink title={`${comp.name} · ${entryName(first)}`} />
      <p className="mt-4 text-center text-[12px] text-neutral-500">{t("გთხოვთ მოხვიდეთ დაწყებამდე 1 საათით ადრე.")}</p>
    </div>
  );
}
