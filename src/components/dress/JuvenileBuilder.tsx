"use client";

import { useMemo, useState } from "react";
import { Ban, CheckCircle2, TriangleAlert } from "lucide-react";
import { useLang } from "@/lib/i18n/client";
import { JUV_EXAMPLES } from "@/lib/dressRules";

// Juvenile girls' dress builder and checker. The neckline, sleeve and skirt
// pictures are the allowed cuts from the WDSF appendix II; the rest of the
// choices (length, colour, fabric, decoration) are checked against the rules.

const img = (n: string) => `/dress/wdsf/${n}.svg`;
type T = { ka: string; en: string };
const NECKS: T[] = [
  { ka: "მრგვალი, მაღალი", en: "Round, high" },
  { ka: "მრგვალი, ღრმა", en: "Round, scooped" },
  { ka: "განიერი", en: "Wide" },
  { ka: "ჭრილით", en: "With a slit" },
  { ka: "კვადრატული", en: "Square" },
  { ka: "V-ჭრილი", en: "V-neck" },
  { ka: "გულისებრი", en: "Sweetheart" },
  { ka: "საყელოთი", en: "With a collar" },
  { ka: "მაღალი საყელო", en: "Stand collar" },
];
const SLEEVES: T[] = [
  { ka: "ძალიან მოკლე", en: "Cap" },
  { ka: "მოკლე", en: "Short" },
  { ka: "იდაყვამდე", en: "Elbow" },
  { ka: "გრძელი", en: "Long" },
  { ka: "ფუშფუშა, მოკლე", en: "Puff, short" },
  { ka: "ფუშფუშა, გრძელი", en: "Puff, long" },
];
const SKIRTS: (T & { isNew?: boolean })[] = [
  { ka: "სწორი წელით", en: "Straight waist" },
  { ka: "V-წელით", en: "V-waist" },
  { ka: "პლისე", en: "Pleated" },
  { ka: "დაბალი წელით", en: "Low waist" },
  { ka: "V-წელი, ზოლით", en: "V-waist with band" },
  { ka: "პანელებით", en: "Panelled", isNew: true },
  { ka: "ჩასმული სოლებით", en: "With godets", isNew: true },
];
const COLORS = [
  { c: "#c0192c", ka: "წითელი", en: "Red" },
  { c: "#2346b5", ka: "ლურჯი", en: "Blue" },
  { c: "#0f8b8d", ka: "ფირუზისფერი", en: "Teal" },
  { c: "#6d2bb3", ka: "იისფერი", en: "Purple" },
  { c: "#e0567a", ka: "ვარდისფერი", en: "Pink" },
  { c: "#151515", ka: "შავი", en: "Black" },
  { c: "#f2c230", ka: "ყვითელი", en: "Yellow" },
  { c: "#1f7a3a", ka: "მწვანე", en: "Green" },
  { c: "#e9c6ad", ka: "კანის ფერი", en: "Skin colour", skin: true },
];

// extra choices: ok = allowed, otherwise the rule it breaks
const EXTRAS: { key: string; label: T; ok: boolean; rule?: T }[] = [
  { key: "drape", label: { ka: "დრაპირება და ნაკეცები", en: "Draping and pleating" }, ok: true },
  { key: "fabrics", label: { ka: "ერთი ფერის სხვადასხვა ქსოვილი", en: "Different fabrics in one colour" }, ok: true },
  { key: "under", label: { ka: "ერთი მარტივი წრიული ქვედა ქვედაბოლო", en: "One simple circular underskirt" }, ok: true },
  { key: "lined", label: { ka: "გამჭვირვალე ქსოვილი იმავე ფერის სარჩულით", en: "See-through fabric lined in the same colour" }, ok: true },
  { key: "frills", label: { ka: "ფრილები ქვედაბოლოზე", en: "Frills on the skirt" }, ok: false, rule: { ka: "ფრილები ქვედაბოლოზე ან ქვედა ქვედაბოლოზე აკრძალულია", en: "Frills on the skirt or underskirt are not allowed" } },
  { key: "boning", label: { ka: "ბალენი ან სათევზაო ძაფი კიდეში", en: "Boning or fishing line in the hem" }, ok: false, rule: { ka: "ბალენი, რბილი ბალენი ან სათევზაო ძაფი ქვედაბოლოს კიდეში აკრძალულია", en: "Boning, soft boning or fishing line in the hem are not allowed" } },
  { key: "petticoat", label: { ka: "დიდი, ფუშფუშა ქვედა ქვედაბოლო", en: "A big, full underskirt" }, ok: false, rule: { ka: "დაშვებულია მხოლოდ ერთი მარტივი წრიული ქვედა ქვედაბოლო", en: "Only one simple circular underskirt is allowed" } },
  { key: "stones", label: { ka: "სტრაზები, თვალები, მძივები", en: "Rhinestones, sequins, beads" }, ok: false, rule: { ka: "იუვენალებისთვის ნებისმიერი დეკორაცია აკრძალულია", en: "Any decoration is not allowed for juveniles" } },
  { key: "shiny", label: { ka: "ბრჭყვიალა ქსოვილი (მეტალიკი, ბლესტკი)", en: "Shiny fabric (metallic, glitter)" }, ok: false, rule: { ka: "ქსოვილი ბრჭყვიალა ეფექტით აკრძალულია", en: "Basic material with light effects is not allowed" } },
  { key: "deco", label: { ka: "ყვავილი, ბაფთა, მაქმანი, ფოჩი", en: "Flowers, bows, lace, fringe" }, ok: false, rule: { ka: "იუვენალებისთვის ნებისმიერი დეკორაცია აკრძალულია, უბრჭყვიალოც", en: "Any decoration is not allowed for juveniles, even without light effects" } },
  { key: "sheer", label: { ka: "გამჭვირვალე ქსოვილი სარჩულის გარეშე", en: "See-through fabric without lining" }, ok: false, rule: { ka: "გამჭვირვალე ქსოვილს იმავე ფერის გაუმჭვირვალე სარჩული სჭირდება", en: "See-through fabric must be lined with a non-transparent fabric of the same colour" } },
];

function Tile({ src, label, active, onClick, badge }: { src: string; label: string; active: boolean; onClick: () => void; badge?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`group relative flex flex-col items-center overflow-hidden rounded-2xl border bg-white p-1.5 text-center transition ${active ? "border-[#8B1E0F] ring-2 ring-[#8B1E0F]/25" : "border-neutral-200 hover:border-neutral-400"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading="lazy" className="h-20 w-full object-contain md:h-24" />
      <span className={`mt-1 line-clamp-2 text-[11.5px] font-medium leading-tight ${active ? "text-[#8B1E0F]" : "text-neutral-600"}`}>{label}</span>
      {badge && <span className="absolute right-1 top-1 rounded-full bg-[#8B1E0F] px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-white">{badge}</span>}
    </button>
  );
}

export default function JuvenileBuilder() {
  const lang = useLang();
  const en = lang === "en";
  const tx = (t: T) => (en ? t.en : t.ka);
  const L = (ka: string, e: string) => (en ? e : ka);

  const [neck, setNeck] = useState(0);
  const [sleeve, setSleeve] = useState(1);
  const [skirt, setSkirt] = useState(0);
  const [len, setLen] = useState(-5); // cm from the knee, negative = above
  const [color, setColor] = useState(0);
  const [twoColours, setTwoColours] = useState(false);
  const [extras, setExtras] = useState<Set<string>>(new Set());
  const toggle = (k: string) => setExtras((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  const problems = useMemo(() => {
    const p: T[] = [];
    if (len < -10) p.push({ ka: `სიგრძე: მუხლზე ${-len} სმ-ით მაღლა — მაქსიმუმ 10 სმ შეიძლება`, en: `Length: ${-len} cm above the knee — at most 10 cm allowed` });
    if (len > 3) p.push({ ka: "სიგრძე: მუხლისთავის ქვემოთ უფრო გრძელი არ უნდა იყოს", en: "Length: must not be longer than just below the kneecap" });
    if (COLORS[color].skin) p.push({ ka: "კანის ფერი აკრძალულია", en: "Skin colour is not allowed" });
    if (twoColours) p.push({ ka: "კაბა ერთი ფერის უნდა იყოს", en: "The dress must be one colour" });
    for (const e of EXTRAS) if (!e.ok && extras.has(e.key)) p.push(e.rule!);
    return p;
  }, [len, color, twoColours, extras]);
  const ok = problems.length === 0;
  const lenText = len === 0 ? L("მუხლზე", "At the knee") : len < 0 ? L(`მუხლზე ${-len} სმ-ით მაღლა`, `${-len} cm above the knee`) : L(`მუხლის ქვემოთ ${len} სმ`, `${len} cm below the knee`);

  const H = ({ children, hint }: { children: React.ReactNode; hint?: string }) => (
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <div className="text-[13.5px] font-bold text-neutral-900">{children}</div>
      {hint && <div className="text-[11.5px] text-neutral-400">{hint}</div>}
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
        {/* the assembled dress */}
        <div className="space-y-3 lg:sticky lg:top-24">
          <div className={`flex items-start gap-3 rounded-2xl p-4 ring-1 ${ok ? "bg-green-50 ring-green-200" : "bg-red-50 ring-red-200"}`}>
            {ok ? <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-green-600" /> : <Ban size={22} className="mt-0.5 shrink-0 text-red-600" />}
            <div className="min-w-0">
              <div className={`text-[15px] font-bold ${ok ? "text-green-800" : "text-red-800"}`}>
                {ok ? L("ეს კაბა დაშვებულია", "This dress is allowed") : L(`არ არის დაშვებული · ${problems.length} დარღვევა`, `Not allowed · ${problems.length} ${problems.length === 1 ? "issue" : "issues"}`)}
              </div>
              {!ok && (
                <ul className="mt-1.5 space-y-1">
                  {problems.map((p, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[13px] leading-snug text-red-800">
                      <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                      {tx(p)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
            <div className="grid grid-cols-3 divide-x divide-neutral-100">
              {[
                { t: L("ყელი", "Neckline"), src: img(`neck-${neck + 1}`), v: tx(NECKS[neck]) },
                { t: L("სახელო", "Sleeves"), src: img(`sleeve-${sleeve + 1}`), v: tx(SLEEVES[sleeve]) },
                { t: L("ქვედაბოლო", "Skirt"), src: img(`skirt-${skirt + 1}`), v: tx(SKIRTS[skirt]) },
              ].map((x) => (
                <div key={x.t} className="flex flex-col items-center p-3">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">{x.t}</div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.src} alt={x.v} className="mt-2 h-28 w-full object-contain md:h-36" />
                  <div className="mt-2 text-center text-[12.5px] font-semibold leading-tight text-neutral-800">{x.v}</div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 divide-x divide-neutral-100 border-t border-neutral-100 text-[13px]">
              <div className="flex items-center gap-2.5 px-4 py-3">
                <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10" style={{ background: COLORS[color].c }}>
                  {twoColours && <span className="absolute inset-y-0 right-0 w-1/2 bg-white" />}
                </span>
                <span className="font-medium text-neutral-800">{tx(COLORS[color])}{twoColours ? L(" + მეორე ფერი", " + second colour") : ""}</span>
              </div>
              <div className="px-4 py-3 font-medium text-neutral-800">{lenText}</div>
            </div>
          </div>
        </div>

        {/* choices */}
        <div className="space-y-6">
          <div>
            <H hint={L("ყველა დაშვებულია", "all allowed")}>{L("ყელი", "Neckline")}</H>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {NECKS.map((n, i) => <Tile key={i} src={img(`neck-${i + 1}`)} label={tx(n)} active={neck === i} onClick={() => setNeck(i)} />)}
            </div>
          </div>
          <div>
            <H hint={L("ყველა დაშვებულია", "all allowed")}>{L("სახელო", "Sleeves")}</H>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {SLEEVES.map((n, i) => <Tile key={i} src={img(`sleeve-${i + 1}`)} label={tx(n)} active={sleeve === i} onClick={() => setSleeve(i)} />)}
            </div>
          </div>
          <div>
            <H hint={L("1–3 ნახევარწრე, სწორი ან პლისე", "1–3 half circles, plain or pleated")}>{L("ქვედაბოლო", "Skirt")}</H>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {SKIRTS.map((n, i) => <Tile key={i} src={img(`skirt-${i + 1}`)} label={tx(n)} active={skirt === i} onClick={() => setSkirt(i)} badge={n.isNew ? L("ახალი", "new") : undefined} />)}
            </div>
          </div>

          <div>
            <H hint={L("მუხლზე მაქს. 10 სმ-ით მაღლა — მუხლისთავის ქვემოთ", "max 10 cm above the knee — just below the kneecap")}>{L("სიგრძე", "Length")}</H>
            <div className="rounded-2xl border border-neutral-200 bg-white px-4 py-3">
              <div className={`text-[14px] font-semibold ${len < -10 || len > 3 ? "text-red-700" : "text-neutral-900"}`}>{lenText}</div>
              <div className="relative mt-3">
                <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-green-200" style={{ left: `${((-10 + 20) / 35) * 100}%`, width: `${(13 / 35) * 100}%` }} />
                <input type="range" min={-20} max={15} step={1} value={len} onChange={(e) => setLen(Number(e.target.value))} aria-label={L("სიგრძე", "Length")} className="relative w-full accent-[#8B1E0F]" />
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-neutral-400">
                <span>{L("მოკლე", "Short")}</span>
                <span>{L("მუხლი", "Knee")}</span>
                <span>{L("გრძელი", "Long")}</span>
              </div>
            </div>
          </div>

          <div>
            <H hint={L("ერთი ფერი, კანის ფერის გარდა", "one colour, not skin colour")}>{L("ფერი", "Colour")}</H>
            <div className="flex flex-wrap items-center gap-2">
              {COLORS.map((c, i) => (
                <button key={c.c} type="button" aria-label={tx(c)} title={tx(c)} onClick={() => setColor(i)} className={`h-9 w-9 rounded-full ring-offset-2 transition ${color === i ? "ring-2 ring-[#8B1E0F]" : "ring-1 ring-black/10"}`} style={{ background: c.c }} />
              ))}
              <button type="button" onClick={() => setTwoColours((v) => !v)} aria-pressed={twoColours} className={`ml-1 rounded-full px-3 py-2 text-[12.5px] font-medium transition ${twoColours ? "bg-[#8B1E0F] text-white" : "bg-white text-neutral-700 ring-1 ring-neutral-200"}`}>
                {L("ორი ფერი", "Two colours")}
              </button>
            </div>
          </div>

          <div>
            <H>{L("ქსოვილი და დეკორაცია", "Fabric and decoration")}</H>
            <div className="flex flex-wrap gap-1.5">
              {EXTRAS.map((e) => {
                const on = extras.has(e.key);
                return (
                  <button key={e.key} type="button" onClick={() => toggle(e.key)} aria-pressed={on} className={`rounded-full px-3 py-2 text-[12.5px] font-medium transition ${on ? (e.ok ? "bg-green-600 text-white" : "bg-red-600 text-white") : "bg-white text-neutral-700 ring-1 ring-neutral-200 hover:ring-neutral-400"}`}>
                    {tx(e.label)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* on phones the verdict at the top scrolls away: repeat it under the choices */}
      <div className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-[14px] font-bold ring-1 lg:hidden ${ok ? "bg-green-50 text-green-800 ring-green-200" : "bg-red-50 text-red-800 ring-red-200"}`}>
        {ok ? <CheckCircle2 size={18} className="shrink-0 text-green-600" /> : <Ban size={18} className="shrink-0 text-red-600" />}
        {ok ? L("ეს კაბა დაშვებულია", "This dress is allowed") : L(`არ არის დაშვებული · ${problems.length} დარღვევა`, `Not allowed · ${problems.length} ${problems.length === 1 ? "issue" : "issues"}`)}
      </div>

      <div>
        <div className="mb-3 text-[13.5px] font-bold text-neutral-900">{L("დაშვებული კაბების მაგალითები (WDSF)", "Examples of allowed dresses (WDSF)")}</div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {JUV_EXAMPLES.map((src) => (
            <div key={src} className="rounded-2xl border border-neutral-200 bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={L("დაშვებული კაბის მაგალითი", "Allowed dress example")} loading="lazy" className="h-44 w-full object-contain md:h-52" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
