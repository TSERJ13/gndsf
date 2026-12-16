import Link from "next/link";
import { CalendarDays, ChevronRight, MapPin, PlayCircle, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { gcLiveNow, gcStream, GC_START } from "@/lib/live";
import ShareLink from "@/components/ShareLink";
import Countdown from "./Countdown";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return {
    title: t("საქართველოს თასი 2026 — ტრანსლაცია"),
    description: t("საქართველოს თასი სპორტულ ცეკვებში და წლის სპორტსმენის დაჯილდოვება · 19–20 დეკემბერი, თბილისი"),
  };
}

const logos = [
  { src: "/partners/ministry.png", alt: "Ministry of Sport of Georgia", h: "h-14 md:h-16" },
  { src: "/partners/gndsf.png", alt: "GNDSF", h: "h-12 md:h-14" },
  { src: "/partners/wdsf.png", alt: "World DanceSport Federation", h: "h-9 md:h-11" },
  { src: "/partners/tbilisi.png", alt: "Tbilisi City Hall", h: "h-12 md:h-14" },
];

// Broadcast page for Georgia Cup 2026 + Athlete of the Year Awards.
// The stream link is set by the federation in portal settings.
export default async function GeorgiaCupLive() {
  const t = await getT();
  const [stream, comp] = await Promise.all([
    gcStream(),
    db.competition
      .findFirst({
        where: { startDate: { gte: new Date("2026-12-18"), lte: new Date("2026-12-20") } },
        select: { id: true, categories: { select: { id: true, number: true, name: true, day: true, startTime: true, resultsPublished: true }, orderBy: [{ number: "asc" }] } },
      })
      .catch(() => null),
  ]);
  const live = gcLiveNow();
  // Programme: categories with a day and start time, by day; "now" and
  // "next" are worked out in Tbilisi time.
  const cats = (comp?.categories ?? []).filter((c) => c.day && c.startTime);
  const dayKey = (d: Date) => d.toISOString().slice(0, 10);
  const dayLabel = (k: string) => new Intl.DateTimeFormat(t.lang === "en" ? "en-GB" : "ka-GE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(k));
  const tb = new Date(Date.now() + 4 * 3600000);
  const nowKey = tb.toISOString().slice(0, 10);
  const nowHm = tb.toISOString().slice(11, 16);
  const days = [...new Set(cats.map((c) => dayKey(c.day!)))].sort();
  const sorted = [...cats].sort((a, b) => dayKey(a.day!).localeCompare(dayKey(b.day!)) || a.startTime!.localeCompare(b.startTime!));
  const nextIdx = sorted.findIndex((c) => dayKey(c.day!) > nowKey || (dayKey(c.day!) === nowKey && c.startTime! > nowHm));
  const curIdx = live ? (nextIdx === -1 ? sorted.length - 1 : nextIdx - 1) : -1;
  const curId = curIdx >= 0 ? sorted[curIdx].id : null;
  const nextId = live && nextIdx >= 0 ? sorted[nextIdx].id : null;
  const results = (comp?.categories ?? []).filter((c) => c.resultsPublished);

  return (
    <div className="bg-[#0d0507] text-white">
      <section className="relative overflow-hidden">
        <div className="gc-bg" />
        <div className="gc-rays" />
        <div className="relative mx-auto max-w-5xl px-4 pb-8 pt-10 text-center md:pb-10 md:pt-14">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-[12px]">
            <span className={`gc-dot ${live ? "gc-dot-live" : ""}`} />
            <span className="font-bold tracking-wider">{live ? "LIVE" : t("ტრანსლაცია")}</span>
            <span className="opacity-60">·</span>
            <span>19–20 {t("დეკემბერი")}</span>
          </div>
          <h1 className="mt-5 text-[38px] font-black leading-[1.05] tracking-tight md:text-[60px]">
            <span className="gc-silver">{t("საქართველოს თასი")}</span> <span className="cb-gold">2026</span>
          </h1>
          <p className="mt-2 text-[15px] text-white/70 md:text-[17px]">{t("სპორტულ ცეკვებში")}</p>
          <div className="mx-auto mt-5 inline-flex flex-col items-center gap-1 border-y border-[#e0b95f]/30 px-6 py-3">
            <span className="gc-silver text-[18px] font-bold md:text-[22px]">{t("წლის სპორტსმენის დაჯილდოვება")}</span>
            <span className="cb-gold text-[11px] font-bold uppercase tracking-[0.28em]">DanceSport Athlete of the Year Awards</span>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[14px] text-white/80">
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={16} className="text-[#e0b95f]" />19–20 {t("დეკემბერი")}, 2026</span>
            <span className="inline-flex items-center gap-1.5"><MapPin size={16} className="text-[#e0b95f]" />Hotels &amp; Preference Hualing Tbilisi</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4">
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-black shadow-2xl">
          {stream.id ? (
            <div className="relative aspect-video">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${stream.id}?autoplay=1&mute=1&rel=0`}
                title={t("საქართველოს თასი 2026 — ტრანსლაცია")}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="absolute inset-0 h-full w-full"
              />
            </div>
          ) : (
            <div className="relative flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="gc-bg opacity-70" />
              <span className="relative flex h-16 w-16 items-center justify-center rounded-full border border-white/20 bg-white/5">
                <PlayCircle size={30} className="text-white/80" />
              </span>
              <div className="relative text-[18px] font-bold md:text-[22px]">
                {live ? t("ტრანსლაცია მალე დაიწყება") : `${t("ტრანსლაცია დაიწყება")} 19 ${t("დეკემბერს")}, 11:00`}
              </div>
              {!live && <Countdown to={GC_START.toISOString()} labels={[t("დღე"), t("საათი"), t("წუთი"), t("წამი")]} />}
              <a href="https://www.youtube.com/@gndsf" target="_blank" rel="noopener noreferrer" className="relative mt-1 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[13.5px] font-bold text-[#8B1E0F]">
                <PlayCircle size={17} />YouTube @gndsf
              </a>
            </div>
          )}
        </div>

        {comp && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Link href={`/competitions/${comp.id}?tab=competitions`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:bg-white/[0.07]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e0b95f]/15 text-[#e0b95f]"><CalendarDays size={20} /></span>
              <span className="flex-1 text-[15px] font-semibold">{t("კატეგორიები და გრაფიკი")}</span>
              <ChevronRight size={18} className="text-white/40" />
            </Link>
            <Link href={`/competitions/${comp.id}?tab=standings`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:bg-white/[0.07]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e0b95f]/15 text-[#e0b95f]"><Trophy size={20} /></span>
              <span className="flex-1 text-[15px] font-semibold">{t("შედეგები")}</span>
              <ChevronRight size={18} className="text-white/40" />
            </Link>
          </div>
        )}
      </section>

      <section className="mx-auto max-w-5xl px-4">
        <div className="mx-auto max-w-sm">
          <ShareLink title={t("საქართველოს თასი 2026 — ტრანსლაცია")} />
        </div>
      </section>

      {days.length > 0 && (
        <section className="mx-auto max-w-5xl px-4 pt-10">
          <h2 className="text-[20px] font-bold">{t("პროგრამა")}</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {days.map((k) => (
              <div key={k} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                <div className="border-b border-white/10 px-4 py-2.5 text-[12px] font-bold uppercase tracking-wider text-[#e0b95f]">{dayLabel(k)}</div>
                {sorted.filter((c) => dayKey(c.day!) === k).map((c) => {
                  const on = c.id === curId;
                  const nx = c.id === nextId;
                  return (
                    <Link
                      key={c.id}
                      href={comp ? `/competitions/${comp.id}?tab=competitions&cat=${c.id}` : "#"}
                      className={`flex items-center gap-3 border-b border-white/5 px-4 py-2.5 last:border-b-0 hover:bg-white/[0.04] ${on ? "bg-[#8B1E0F]/40" : ""}`}
                    >
                      <span className={`w-12 shrink-0 text-[14px] font-bold tabular-nums ${on ? "text-white" : "text-[#e0b95f]"}`}>{c.startTime}</span>
                      <span className="min-w-0 flex-1 truncate text-[14px] text-white/90">{c.name}</span>
                      {on && <span className="shrink-0 rounded-full bg-[#e5383b] px-2 py-0.5 text-[10.5px] font-bold">{t("ახლა")}</span>}
                      {nx && <span className="shrink-0 rounded-full border border-white/25 px-2 py-0.5 text-[10.5px] font-bold text-white/80">{t("შემდეგი")}</span>}
                      {c.resultsPublished && !on && !nx && <Trophy size={14} className="shrink-0 text-[#e0b95f]" />}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      )}

      {results.length > 0 && comp && (
        <section className="mx-auto max-w-5xl px-4 pt-10">
          <h2 className="text-[20px] font-bold">{t("გამოქვეყნებული შედეგები")}</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {results.map((c) => (
              <Link key={c.id} href={`/competitions/${comp.id}?tab=competitions&cat=${c.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[13px] hover:bg-white/[0.08]">
                <Trophy size={13} className="text-[#e0b95f]" />
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-5xl px-4 pb-28 pt-10">
        <div className="text-center text-[11px] font-bold uppercase tracking-[0.25em] text-white/40">{t("მხარდაჭერით")}</div>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-6 opacity-85">
          {logos.map((l) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={l.src} src={l.src} alt={l.alt} className={`w-auto ${l.h}`} />
          ))}
        </div>
      </section>
    </div>
  );
}
