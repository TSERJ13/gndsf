"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Ban, CheckCircle2, Footprints, Gem, Hand, Scissors, Sparkles, TriangleAlert, Wand2 } from "lucide-react";
import { useLang } from "@/lib/i18n/client";
import { AGES, looks, photoFor, ruleRows, type Age, type Disc, type Gender, type L, type Verdict } from "@/lib/dressRules";

const Mannequin3D = dynamic(() => import("./Mannequin3D"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse rounded-3xl bg-neutral-100" /> });

const ICON = { sparkle: Sparkles, shoe: Footprints, hair: Scissors, makeup: Wand2, gem: Gem };
const VERDICT: Record<Verdict, { cls: string; label: L; Icon: typeof Ban }> = {
  no: { cls: "bg-red-50 text-red-700 ring-red-200", label: { ka: "აკრძალულია", en: "Not allowed" }, Icon: Ban },
  limit: { cls: "bg-amber-50 text-amber-800 ring-amber-200", label: { ka: "შეზღუდვით", en: "With limits" }, Icon: TriangleAlert },
  free: { cls: "bg-green-50 text-green-700 ring-green-200", label: { ka: "თავისუფლად", en: "No restriction" }, Icon: CheckCircle2 },
};

function Seg<V extends string>({ value, onChange, options }: { value: V; onChange: (v: V) => void; options: { v: V; label: string; sub?: string }[] }) {
  return (
    <div className="grid gap-1 rounded-2xl bg-neutral-100 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          aria-pressed={value === o.v}
          className={`flex min-h-[48px] flex-col items-center justify-center whitespace-nowrap rounded-xl px-2 py-2 text-center text-[14px] font-semibold leading-tight transition ${value === o.v ? "bg-white text-[#8B1E0F] shadow-sm" : "text-neutral-500 hover:text-neutral-900"}`}
        >
          {o.label}
          {o.sub && <span className="mt-0.5 block text-[11px] font-medium text-neutral-400">{o.sub}</span>}
        </button>
      ))}
    </div>
  );
}

export default function DressExplorer() {
  const lang = useLang();
  const tx = (l: L) => (lang === "en" ? l.en : l.ka);
  const [age, setAge] = useState<Age>("juv");
  const [g, setG] = useState<Gender>("F");
  const [d, setD] = useState<Disc>("LA");
  const [pick, setPick] = useState(0);
  const list = useMemo(() => looks(age, g, d), [age, g, d]);
  const look = list[Math.min(pick, list.length - 1)];
  const rows = useMemo(() => ruleRows(age, g), [age, g]);
  const photo = photoFor(age, look.id);

  return (
    <div className="space-y-6">
      <div className="space-y-2.5">
        <Seg value={age} onChange={(v) => { setAge(v); setPick(0); }} options={AGES.map((a) => ({ v: a.key, label: tx(a.label), sub: tx(a.sub) || undefined }))} />
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Seg value={g} onChange={(v) => { setG(v); setPick(0); }} options={[{ v: "F", label: lang === "en" ? "Girls / Ladies" : "გოგონები" }, { v: "M", label: lang === "en" ? "Boys / Men" : "ბიჭები" }]} />
          <Seg value={d} onChange={(v) => { setD(v); setPick(0); }} options={[{ v: "ST", label: lang === "en" ? "Standard" : "სტანდარტი" }, { v: "LA", label: lang === "en" ? "Latin" : "ლათინური" }]} />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:items-start">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#f7f3ef] to-[#ece4dc]">
          {photo ? (
            <div className="relative h-[460px] w-full overflow-hidden md:h-[560px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt={tx(look.name)} className="relative mx-auto h-full w-auto object-contain" />
            </div>
          ) : (
            <Mannequin3D outfit={look.outfit} label={tx(look.name)} className="h-[420px] w-full md:h-[520px]" />
          )}
          <div className={`pointer-events-none absolute inset-x-0 bottom-3 justify-center ${photo ? "hidden" : "flex"}`}>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/80 px-3 py-1 text-[11.5px] text-neutral-500 backdrop-blur">
              <Hand size={13} />
              {lang === "en" ? "Drag to turn" : "ატრიალეთ"}
            </span>
          </div>
          {list.length > 1 && (
            <div className="absolute inset-x-3 top-3 flex justify-center gap-1.5">
              {list.map((l, i) => (
                <button key={l.id} type="button" onClick={() => setPick(i)} className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold shadow-sm transition ${i === pick ? "bg-[#8B1E0F] text-white" : "bg-white/90 text-neutral-700"}`}>
                  {tx(l.name)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#8B1E0F]">{lang === "en" ? "What to wear" : "რა უნდა ეცვას"}</div>
            <h3 className="mt-1 text-[22px] font-bold leading-tight text-neutral-900">{tx(look.name)}</h3>
          </div>
          <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            {look.items.map((it, i) => (
              <li key={i} className="flex items-start gap-3 px-4 py-3 text-[14.5px] leading-snug text-neutral-800">
                {it.color ? (
                  <span className="mt-0.5 h-5 w-5 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: it.color }} />
                ) : (
                  <CheckCircle2 size={20} className="mt-px shrink-0 text-green-600" />
                )}
                <span>{tx(it.text)}</span>
              </li>
            ))}
          </ul>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {rows.map((r) => {
              const v = VERDICT[r.verdict];
              const I = ICON[r.icon];
              return (
                <div key={r.icon} className="rounded-2xl border border-neutral-200 bg-white p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-600"><I size={16} /></span>
                    <span className="min-w-0 flex-1 text-[13.5px] font-bold leading-tight text-neutral-900">{tx(r.title)}</span>
                  </div>
                  <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1 ${v.cls}`}>
                    <v.Icon size={12} />
                    {tx(v.label)}
                  </span>
                  {r.verdict !== "free" && (
                    <ul className="mt-2 space-y-1">
                      {r.lines.map((l, i) => (
                        <li key={i} className="text-[12.5px] leading-snug text-neutral-600">{tx(l)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
