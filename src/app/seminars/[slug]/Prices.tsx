"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";

export type PriceRow = { k: string; name: string; v: string };
export type LessonRow = { id: string; name: string; sub: string; photo: string | null; v: string };

const EV = "gndsf:prices";

// The header "Prices" button: opens / closes the price list right under the buttons.
export function PricesButton({ label, className }: { label: string; className: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setOpen((e as CustomEvent<boolean>).detail);
    window.addEventListener(EV + ":state", on);
    return () => window.removeEventListener(EV + ":state", on);
  }, []);
  return (
    <button type="button" aria-expanded={open} onClick={() => window.dispatchEvent(new Event(EV))} className={`${className} inline-flex items-center justify-center gap-2 ${open ? "bg-[#c49a5b]/15" : ""}`}>
      {label}
      <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  );
}

export function PricesDrop({
  seminar, lessons, labels,
}: {
  seminar: PriceRow[];
  lessons: LessonRow[];
  labels: { seminar: string; individual: string; perLesson: string };
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"seminar" | "individual">(seminar.length ? "seminar" : "individual");
  useEffect(() => {
    const toggle = () => setOpen((o) => !o);
    window.addEventListener(EV, toggle);
    return () => window.removeEventListener(EV, toggle);
  }, []);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(EV + ":state", { detail: open }));
  }, [open]);
  if (!open) return null;

  const tabs = [
    ...(seminar.length ? [{ id: "seminar" as const, label: labels.seminar }] : []),
    ...(lessons.length ? [{ id: "individual" as const, label: labels.individual }] : []),
  ];

  return (
    <div className="mt-5 rounded-2xl border border-[#c49a5b]/40 bg-white/[0.03] p-3 md:p-4">
      {tabs.length > 1 && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[0.06] p-1">
          {tabs.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setTab(x.id)}
              className={`rounded-lg py-2.5 text-[13px] font-bold uppercase tracking-wider transition ${tab === x.id ? "bg-[#c49a5b] text-black" : "text-white/60 hover:text-white"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      )}

      {tab === "seminar" ? (
        <ul className="mt-3 divide-y divide-white/10">
          {seminar.map((r) => (
            <li key={r.k} className="flex items-center justify-between gap-4 px-2 py-3">
              <span className="text-[15px] text-white/80">{r.name}</span>
              <span className="shrink-0 text-xl font-bold tabular-nums text-[#e6c88f]">{r.v}</span>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mt-3 px-2 text-[12.5px] text-white/45">{labels.perLesson}</p>
          <ul className="mt-2 divide-y divide-white/10">
            {lessons.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-2 py-3">
                {c.photo ? (
                  <img src={c.photo} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 font-bold text-white/60">{c.name.slice(0, 1)}</span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold leading-snug text-white">{c.name}</span>
                  {c.sub && <span className="block text-xs text-white/50">{c.sub}</span>}
                </span>
                <span className="shrink-0 text-xl font-bold tabular-nums text-[#e6c88f]">{c.v}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
