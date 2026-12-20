"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Ban, CheckCircle2, Hand } from "lucide-react";
import { useLang } from "@/lib/i18n/client";
import type { Neck, Outfit, Sleeve } from "./Mannequin3D";
import { JUV_EXAMPLES } from "@/lib/dressRules";

const Mannequin3D = dynamic(() => import("./Mannequin3D"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse rounded-3xl bg-neutral-100" /> });

type Opt<V> = { v: V; ka: string; en: string };
const NECKS: Opt<Neck>[] = [
  { v: "round", ka: "მრგვალი", en: "Round" },
  { v: "boat", ka: "ნავისებრი", en: "Boat" },
  { v: "square", ka: "კვადრატული", en: "Square" },
  { v: "v", ka: "V-ჭრილი", en: "V-neck" },
  { v: "sweetheart", ka: "გულისებრი", en: "Sweetheart" },
  { v: "polo", ka: "მაღალი საყელო", en: "Stand collar" },
];
const SLEEVES: Opt<Sleeve>[] = [
  { v: "cap", ka: "ძალიან მოკლე", en: "Cap" },
  { v: "short", ka: "მოკლე", en: "Short" },
  { v: "elbow", ka: "იდაყვამდე", en: "Elbow" },
  { v: "threeq", ka: "სამი მეოთხედი", en: "Three-quarter" },
  { v: "long", ka: "გრძელი", en: "Long" },
  { v: "puffShort", ka: "ფუშფუშა", en: "Puff" },
];
type SkirtKey = "half1" | "half2" | "half3" | "pleated" | "basque";
const SKIRTS: (Opt<SkirtKey> & { flare: number; pleats?: number; basque?: boolean })[] = [
  { v: "half1", ka: "1 ნახევარწრე", en: "1 half circle", flare: 0.3 },
  { v: "half2", ka: "2 ნახევარწრე", en: "2 half circles", flare: 0.6 },
  { v: "half3", ka: "3 ნახევარწრე", en: "3 half circles", flare: 0.9 },
  { v: "pleated", ka: "პლისე", en: "Pleated", flare: 0.45, pleats: 22 },
  { v: "basque", ka: "V-წელით", en: "V-waist", flare: 0.6, basque: true },
];
const COLORS = ["#c0192c", "#2346b5", "#0f8b8d", "#6d2bb3", "#e0567a", "#151515", "#f2c230", "#1f7a3a"];

function Chips<V extends string>({ value, onChange, opts, lang }: { value: V; onChange: (v: V) => void; opts: Opt<V>[]; lang: string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {opts.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)} aria-pressed={value === o.v} className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition ${value === o.v ? "bg-[#8B1E0F] text-white" : "bg-white text-neutral-700 ring-1 ring-neutral-200 hover:ring-[#8B1E0F]/40"}`}>
          {lang === "en" ? o.en : o.ka}
        </button>
      ))}
    </div>
  );
}

// Juvenile girls' dress: pick any allowed neckline, sleeve and skirt — every combination is legal.
export default function JuvenileBuilder() {
  const lang = useLang();
  const [neck, setNeck] = useState<Neck>("round");
  const [sl, setSl] = useState<Sleeve>("short");
  const [sk, setSk] = useState<SkirtKey>("half2");
  const [color, setColor] = useState(COLORS[0]);
  const skirt = SKIRTS.find((s) => s.v === sk)!;
  const outfit = useMemo<Outfit>(
    () => ({ gender: "F", child: true, top: { kind: "bodice", color, sleeve: sl, neck }, bottom: { kind: "skirt", color, length: "knee", flare: skirt.flare, pleats: skirt.pleats, basque: skirt.basque }, hair: "bun", socks: "#f5f5f3", shoes: { color: "#d9b38c", heel: 0.03 } }),
    [neck, sl, skirt, color],
  );
  const L = (ka: string, en: string) => (lang === "en" ? en : ka);

  return (
    <div className="space-y-6">
    {JUV_EXAMPLES.length > 0 && (
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {JUV_EXAMPLES.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt={L("დაშვებული კაბის მაგალითი", "Allowed dress example")} loading="lazy" className="aspect-[9/16] w-full rounded-2xl object-cover" />
        ))}
      </div>
    )}
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:items-start">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#f7f3ef] to-[#ece4dc]">
        <Mannequin3D outfit={outfit} label={L("იუვენალი გოგონას კაბა", "Juvenile girl's dress")} className="h-[400px] w-full md:h-[480px]" />
        <span className="pointer-events-none absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/80 px-3 py-1 text-[11.5px] text-neutral-500 backdrop-blur">
          <Hand size={13} />
          {L("ატრიალეთ", "Drag to turn")}
        </span>
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-green-600 px-2.5 py-1 text-[12px] font-semibold text-white shadow-sm">
          <CheckCircle2 size={13} />
          {L("დაშვებულია", "Allowed")}
        </span>
      </div>
      <div className="space-y-4">
        <div>
          <div className="mb-2 text-[13px] font-bold text-neutral-900">{L("ყელი", "Neckline")}</div>
          <Chips value={neck} onChange={setNeck} opts={NECKS} lang={lang} />
        </div>
        <div>
          <div className="mb-2 text-[13px] font-bold text-neutral-900">{L("სახელო", "Sleeves")}</div>
          <Chips value={sl} onChange={setSl} opts={SLEEVES} lang={lang} />
        </div>
        <div>
          <div className="mb-2 text-[13px] font-bold text-neutral-900">{L("ქვედაბოლო", "Skirt")}</div>
          <Chips value={sk} onChange={setSk} opts={SKIRTS} lang={lang} />
        </div>
        <div>
          <div className="mb-2 text-[13px] font-bold text-neutral-900">{L("ფერი — ერთი, კანის ფერის გარდა", "Colour — one, not skin colour")}</div>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button key={c} type="button" aria-label={c} onClick={() => setColor(c)} className={`h-8 w-8 rounded-full ring-offset-2 transition ${color === c ? "ring-2 ring-[#8B1E0F]" : "ring-1 ring-black/10"}`} style={{ background: c }} />
            ))}
          </div>
        </div>
        <ul className="space-y-1.5 rounded-2xl border border-neutral-200 bg-white p-4 text-[13.5px] leading-snug text-neutral-700">
          {[
            [true, L("ქვედაბოლო — 1-დან 3 ნახევარწრემდე, სწორი ან პლისე; ერთი მარტივი წრიული ქვედა ქვედაბოლო", "Skirt — 1 to 3 half circles, plain or pleated; one simple circular underskirt")],
            [true, L("სიგრძე — მუხლზე მაქს. 10 სმ-ით მაღლა, არაუმეტეს მუხლისთავის ქვემოთ", "Length — max 10 cm above the knee, no longer than just below the kneecap")],
            [true, L("ერთი ფერის სხვადასხვა ქსოვილი, დრაპირება და ნაკეცები — დაშვებულია", "Different fabrics in one colour, draping and pleating — allowed")],
            [false, L("ფრილები, ბალენი, სათევზაო ძაფი კიდეში, დიდი ქვედა ქვედაბოლო — აკრძალულია", "Frills, boning, fishing line in the hem, a bigger underskirt — not allowed")],
            [false, L("გამჭვირვალე ქსოვილი სარჩულის გარეშე — აკრძალულია", "See-through fabric without a lining — not allowed")],
          ].map(([ok, text], i) => (
            <li key={i} className="flex items-start gap-2">
              {ok ? <CheckCircle2 size={16} className="mt-px shrink-0 text-green-600" /> : <Ban size={16} className="mt-px shrink-0 text-red-600" />}
              <span>{text as string}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
    </div>
  );
}
