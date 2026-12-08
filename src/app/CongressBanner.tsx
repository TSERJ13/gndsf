import Link from "next/link";
import { getT } from "@/lib/i18n/server";

const lecturers = [
  { photo: "/seminars/coaches/luigi-bodini.jpg", ka: "ლუიჯი ბოდინი", en: "Luigi Bodini", country: "Italy" },
  { photo: "/seminars/coaches/marius-balan.jpg", ka: "მარიუს-ანდრეი ბალანი", en: "Marius-Andrei Balan", country: "Germany" },
  { photo: "/seminars/coaches/malthe-sandra.jpg", ka: "მალტე და სანდრა", en: "Malthe & Sandra", country: "Denmark" },
];

const delay = (s: number) => ({ animationDelay: `${s}s` });

export default async function CongressBanner() {
  const t = await getT();
  return (
    <Link href="/seminars/gndsf-congress-2027" className="cb group" aria-label={t("GNDSF Congress 2027 — რეგისტრაცია")}>
      <div className="cb-beam" />
      <div className="cb-glow" />
      <div className="cb-dust" aria-hidden>
        {[8, 22, 37, 52, 66, 81, 92].map((l, i) => (
          <i key={l} style={{ left: `${l}%`, bottom: `${6 + (i % 3) * 9}%`, animationDelay: `${i * 1.1}s` }} />
        ))}
      </div>

      {/* Scene A — title */}
      <div className="cb-scene">
        <div className="flex flex-col items-center text-center">
          <div className="cb-win cb-gold text-[8.5cqw] font-black leading-none tracking-tight md:text-[3.6cqw]" style={delay(0)}>GNDSF CONGRESS</div>
          <div className="cb-win cb-pill mt-[2cqw] px-[4cqw] py-[1.1cqw] text-[2.8cqw] md:mt-[.8cqw] md:px-[1.8cqw] md:py-[.4cqw] md:text-[1.05cqw]" style={delay(0.2)}>DANCESPORT MASTERCLASS</div>
        </div>
      </div>

      {/* Scene B — lecturers */}
      <div className="cb-scene cb-b">
        <div className="flex items-start justify-center gap-[5cqw] md:gap-[4cqw]">
          {lecturers.map((l, i) => (
            <div key={l.en} className="cb-win flex flex-col items-center text-center" style={delay(4.5 + i * 0.2)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.photo} alt={l.en} className="h-[15cqw] w-[15cqw] rounded-full object-cover object-top ring-1 ring-[#d4af5a]/70 md:h-[6.4cqw] md:w-[6.4cqw]" />
              <div className="mt-[1cqw] text-[2.6cqw] font-bold leading-tight md:mt-[.35cqw] md:text-[.95cqw]">{l.en}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Scene C — date + CTA */}
      <div className="cb-scene cb-c">
        <div className="flex flex-col items-center gap-[2cqw] text-center md:flex-row md:gap-[2.5cqw]">
          <div className="cb-win text-[7.2cqw] font-black leading-none md:text-[3cqw]" style={delay(9)}>
            <span className="text-[#8b1520]">23–24</span> <span className="cb-gold">{t("იანვარი")} 2027</span>
          </div>
          <div className="cb-win" style={delay(9.25)}>
            <div className="cb-pill cb-pulse px-[4.5cqw] py-[1.4cqw] text-[3cqw] transition-transform group-hover:scale-105 md:px-[1.8cqw] md:py-[.5cqw] md:text-[1.1cqw]">
              {t("რეგისტრაცია →")}
            </div>
          </div>
        </div>
      </div>

      <div className="cb-shine" />
      <div className="cb-frame" />
    </Link>
  );
}
