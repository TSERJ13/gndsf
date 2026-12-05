import Link from "next/link";

const lecturers = [
  { photo: "/seminars/coaches/luigi-bodini.jpg", ka: "ლუიჯი ბოდინი", en: "Luigi Bodini", country: "Italy" },
  { photo: "/seminars/coaches/marius-balan.jpg", ka: "მარიუს-ანდრეი ბალანი", en: "Marius-Andrei Balan", country: "Germany" },
  { photo: "/seminars/coaches/malthe-sandra.jpg", ka: "მალტე და სანდრა", en: "Malthe & Sandra", country: "Denmark" },
];

const delay = (s: number) => ({ animationDelay: `${s}s` });

export default function CongressBanner() {
  return (
    <Link href="/seminars/gndsf-congress-2027" className="cb group" aria-label="GNDSF Congress 2027 — რეგისტრაცია">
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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-white.png" alt="" className="cb-win mb-[2.5cqw] h-[11cqw] w-auto rounded-[1cqw] md:mb-[.8cqw] md:h-[4.2cqw] md:rounded-[.4cqw]" style={delay(0)} />
          <div className="cb-win cb-gold text-[5.2cqw] font-semibold leading-none md:text-[2.2cqw]" style={delay(0.15)}>სსცეფ-ის კონგრესი</div>
          <div className="cb-win cb-gold mt-[1.2cqw] text-[10.5cqw] font-black leading-none tracking-tight md:mt-[.4cqw] md:text-[5.6cqw]" style={delay(0.3)}>GNDSF CONGRESS</div>
          <div className="cb-win cb-pill mt-[3.5cqw] px-[5cqw] py-[1.6cqw] text-[3.6cqw] md:mt-[1.2cqw] md:px-[2.2cqw] md:py-[.55cqw] md:text-[1.35cqw]" style={delay(0.5)}>DANCESPORT MASTERCLASS</div>
        </div>
      </div>

      {/* Scene B — lecturers */}
      <div className="cb-scene cb-b">
        <div className="flex w-full items-start justify-center gap-[3cqw] md:gap-[2.4cqw]">
          {lecturers.map((l, i) => (
            <div key={l.en} className="cb-win flex w-[27cqw] flex-col items-center text-center md:w-[12.5cqw]" style={delay(4.5 + i * 0.25)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.photo} alt={l.en} className="aspect-[4/5] w-full object-cover object-top ring-1 ring-[#d4af5a]/60 md:aspect-square" />
              <div className="cb-gold mt-[1.6cqw] text-[2.7cqw] font-semibold leading-tight md:mt-[.5cqw] md:text-[1.05cqw]">{l.ka}</div>
              <div className="text-[2.6cqw] font-bold leading-tight md:text-[1cqw]">{l.en}</div>
              <div className="text-[2.2cqw] uppercase tracking-widest text-white/50 md:text-[.8cqw]">{l.country}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Scene C — date + CTA */}
      <div className="cb-scene cb-c">
        <div className="flex flex-col items-center text-center">
          <div className="cb-win cb-gold text-[4cqw] font-semibold uppercase tracking-[.25em] md:text-[1.3cqw]" style={delay(9)}>თბილისი · Tbilisi</div>
          <div className="cb-win mt-[1.5cqw] text-[9.5cqw] font-black leading-none md:mt-[.5cqw] md:text-[4.8cqw]" style={delay(9.2)}>
            22–24 <span className="cb-gold">იანვარი</span> 2027
          </div>
          <div className="cb-win mt-[4cqw] md:mt-[1.4cqw]" style={delay(9.5)}>
            <div className="cb-pill cb-pulse px-[6cqw] py-[2cqw] text-[3.8cqw] transition-transform group-hover:scale-105 md:px-[2.6cqw] md:py-[.7cqw] md:text-[1.4cqw]">
              რეგისტრაცია →
            </div>
          </div>
        </div>
      </div>

      <div className="cb-shine" />
      <div className="cb-frame" />
    </Link>
  );
}
