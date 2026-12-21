import { CalendarDays, MapPin } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { gcLiveNow, gcStream, GC_START } from "@/lib/live";
import LiveShare from "./LiveShare";
import PlayTease from "./PlayTease";
import Countdown from "./Countdown";
import LivePlayer from "./LivePlayer";
import FacebookPlayer from "./FacebookPlayer";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  const title = t("საქართველოს თასი 2026 — ტრანსლაცია");
  const description = t("საქართველოს თასი სპორტულ ცეკვებში და წლის სპორტსმენის დაჯილდოვება · 19–20 დეკემბერი, თბილისი");
  const images = [{ url: "/og/georgia-cup-2026.jpg", width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    alternates: { canonical: "/georgia-cup-2026" },
    openGraph: { title, description, url: "/georgia-cup-2026", siteName: "GNDSF.GE", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

const logos = [
  { src: "/partners/ministry.png", alt: "Ministry of Sport of Georgia", h: "h-12 md:h-[72px]" },
  { src: "/partners/gndsf.png", alt: "GNDSF", h: "h-11 md:h-16" },
  { src: "/partners/wdsf.png", alt: "World DanceSport Federation", h: "h-9 md:h-12" },
  { src: "/partners/tbilisi.png", alt: "Tbilisi City Hall", h: "h-11 md:h-16" },
];

// Broadcast page for Georgia Cup 2026 + Athlete of the Year Awards.
// The stream link is set by the federation in portal settings.
export default async function GeorgiaCupLive() {
  const t = await getT();
  const stream = await gcStream();
  const live = gcLiveNow();

  return (
    <div className="overflow-x-clip bg-[#0d0507] text-white">
      <section className="relative overflow-hidden">
        <div className="gc-bg" />
        <div className="gc-rays" />
        <div className="relative mx-auto max-w-5xl px-4 pb-7 pt-7 text-center md:pb-10 md:pt-14">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 text-[12px]">
            <span className={`gc-dot ${live ? "gc-dot-live" : ""}`} />
            <span className="font-bold tracking-wider">{live ? "LIVE" : t("ტრანსლაცია")}</span>
            <span className="opacity-60">·</span>
            <span>20 {t("დეკემბერი")}, 19:00</span>
          </div>
          <h1 className="mt-4 text-[34px] font-black leading-[1.08] tracking-tight md:mt-5 md:text-[60px]">
            <span className="gc-silver">{t("საქართველოს თასი")}</span> <span className="cb-gold">2026</span>
          </h1>
          <p className="mt-1.5 text-[14px] text-white/65 md:mt-2 md:text-[17px]">{t("სპორტულ ცეკვებში")}</p>
          <div className="mx-auto mt-5 inline-flex flex-col items-center gap-1 border-y border-[#e0b95f]/30 px-2 py-3 md:px-6">
            <span className="gc-silver text-[17px] font-bold md:text-[22px]">{t("წლის სპორტსმენის დაჯილდოვება")}</span>
            <span className="cb-gold whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.16em] md:text-[11px] md:tracking-[0.28em]">DanceSport Athlete of the Year Awards</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[13px] text-white/75 md:mt-5 md:text-[14px]">
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={16} className="text-[#e0b95f]" />19–20 {t("დეკემბერი")}, 2026</span>
            <span className="inline-flex items-center gap-1.5"><MapPin size={16} className="text-[#e0b95f]" />Hotels &amp; Preference Hualing Tbilisi</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4">
        <div className="relative">
        <div aria-hidden className="pointer-events-none absolute -inset-x-4 -inset-y-8 rounded-[48px] md:-inset-x-10 bg-[radial-gradient(closest-side,rgba(224,185,95,.16),transparent)] blur-2xl" />
        <div className="relative rounded-[22px] md:rounded-[30px] bg-gradient-to-b from-[#e0b95f]/80 via-[#e0b95f]/15 to-[#e0b95f]/45 p-[1.5px] shadow-[0_40px_90px_-30px_rgba(0,0,0,.9)]">
        <div className="relative overflow-hidden rounded-[20.5px] md:rounded-[28.5px] bg-[#050203] ring-1 ring-inset ring-white/5">
          {stream.fb ? (
            <FacebookPlayer url={stream.fb} title={t("საქართველოს თასი 2026 — ტრანსლაცია")} cta={t("უყურეთ Facebook-ზე")} note={t("ტრანსლაცია მიმდინარეობს GNDSF-ის Facebook გვერდზე")} />
          ) : stream.id ? (
            <LivePlayer id={stream.id} live={live} title={t("საქართველოს თასი 2026 — ტრანსლაცია")} />
          ) : (
            <div className="relative flex min-h-[260px] flex-col items-center justify-center gap-2.5 px-4 py-7 text-center md:aspect-video md:min-h-0 md:p-6">
              <div className="gc-bg opacity-40" />
              <PlayTease message={t("ტრანსლაცია ჯერ არ დაწყებულა")} />
              {live ? (
                <div className="relative text-[18px] font-bold md:text-[22px]">{t("ტრანსლაცია მალე დაიწყება")}</div>
              ) : (
                <div className="relative flex flex-col items-center gap-0.5 md:flex-row md:gap-2">
                  <span className="text-[13px] text-white/60 md:text-[22px] md:font-bold md:text-white">{t("ტრანსლაცია დაიწყება")}</span>
                  <span className="text-[19px] font-bold md:text-[22px]">20 {t("დეკემბერს")}, 19:00</span>
                </div>
              )}
              {!live && <Countdown to={GC_START.toISOString()} labels={[t("დღე"), t("საათი"), t("წუთი"), t("წამი")]} />}
            </div>
          )}
        </div>
        </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4">
        <div className="pt-10">
          <LiveShare title={t("საქართველოს თასი 2026 — ტრანსლაცია")} />
        </div>
      </section>



      <section className="mx-auto max-w-5xl px-4 pb-28 pt-9 md:pt-10">
        <div className="text-center text-[11px] font-bold uppercase tracking-[0.25em] text-white/40">{t("მხარდაჭერით")}</div>
        <div className="mt-5 flex flex-nowrap items-center justify-center gap-x-4 opacity-90 md:gap-x-12">
          {logos.map((l) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={l.src} src={l.src} alt={l.alt} className={`w-auto ${l.h}`} />
          ))}
        </div>
      </section>
    </div>
  );
}
