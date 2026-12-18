import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { gcLiveNow } from "@/lib/live";

const logos = [
  { src: "/partners/ministry.png", alt: "Ministry of Sport of Georgia", h: "h-[13cqw] md:h-[5.2cqw]" },
  { src: "/partners/gndsf.png", alt: "GNDSF", h: "h-[12cqw] md:h-[4.8cqw]" },
  { src: "/partners/wdsf.png", alt: "World DanceSport Federation", h: "h-[9cqw] md:h-[3.6cqw]" },
  { src: "/partners/tbilisi.png", alt: "Tbilisi City Hall", h: "h-[12cqw] md:h-[4.8cqw]" },
];
const delay = (s: number) => ({ animationDelay: `${s}s` });

// Home banner for Georgia Cup 2026 + Athlete of the Year Awards, in the
// congress banner's rhythm (three scenes) but wine and silver. A small,
// calm broadcast tag stays in the corner and leads to the live page.
export default async function GeorgiaCupBanner() {
  const t = await getT();
  const live = gcLiveNow();
  return (
    <Link href="/georgia-cup-2026" className="cb gc group" aria-label={t("საქართველოს თასი 2026 — ტრანსლაცია")}>
      <div className="gc-bg" />
      <div className="gc-rays" aria-hidden />
      <div className="cb-dust" aria-hidden>
        {[12, 28, 44, 58, 73, 88].map((l, i) => (
          <i key={l} style={{ left: `${l}%`, bottom: `${8 + (i % 3) * 8}%`, animationDelay: `${i * 1.3}s` }} />
        ))}
      </div>

      {/* Scene A — title */}
      <div className="cb-scene">
        <div className="flex flex-col items-center text-center md:flex-row md:items-baseline md:gap-[1.6cqw]">
          <div className="cb-win gc-silver text-[8cqw] font-black leading-none tracking-tight md:text-[3.4cqw]" style={delay(0)}>{t("საქართველოს თასი")}</div>
          <div className="cb-win cb-gold text-[9.5cqw] font-black leading-none md:text-[3.9cqw]" style={delay(0.15)}>2026</div>
        </div>
      </div>

      {/* Scene B — awards */}
      <div className="cb-scene cb-b">
        <div className="flex flex-col items-center text-center">
          <div className="cb-win gc-silver text-[6cqw] font-black leading-tight md:text-[2.5cqw]" style={delay(4.5)}>{t("წლის სპორტსმენის დაჯილდოვება")}</div>
          <div className="cb-win cb-gold mt-[1.4cqw] text-[2.7cqw] font-bold uppercase tracking-[0.28em] md:mt-[.5cqw] md:text-[.95cqw]" style={delay(4.7)}>DanceSport Athlete of the Year Awards</div>
        </div>
      </div>

      {/* Scene C — partners */}
      <div className="cb-scene cb-c">
        <div className="flex items-center justify-center gap-[6cqw] md:gap-[3.5cqw]">
          {logos.map((l, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={l.src} src={l.src} alt={l.alt} className={`cb-win w-auto opacity-90 ${l.h}`} style={delay(9 + i * 0.15)} />
          ))}
        </div>
      </div>

      {/* Calm broadcast tag + dates */}
      <div className="gc-tag">
        <span className={`gc-dot ${live ? "gc-dot-live" : ""}`} />
        <span className="font-bold tracking-wider">{live ? "LIVE" : t("ტრანსლაცია")}</span>
        <span className="opacity-60">·</span>
        <span>20 {t("დეკემბერი")}, 19:00</span>
      </div>

      <div className="cb-shine" />
      <div className="cb-frame gc-frame" />
    </Link>
  );
}
