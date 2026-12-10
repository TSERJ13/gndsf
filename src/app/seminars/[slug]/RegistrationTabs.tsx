"use client";

import { useState, type ReactNode } from "react";

export type Tab = { id: string; label: string; hint?: string; node: ReactNode };

export default function RegistrationTabs({ tabs, initial }: { tabs: Tab[]; initial?: string }) {
  const [active, setActive] = useState(tabs.some((t) => t.id === initial) ? initial! : tabs[0].id);
  return (
    <div>
      {/* Phones: two per row (an odd last tab takes the full row). From tablets up: all in one row. */}
      <div
        role="tablist"
        style={{ "--n": tabs.length } as React.CSSProperties}
        className="grid grid-cols-2 gap-2 md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]"
      >
        {tabs.map((t, i) => {
          const on = t.id === active;
          const wide = tabs.length % 2 === 1 && i === tabs.length - 1;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={on}
              type="button"
              onClick={() => setActive(t.id)}
              className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-colors ${wide ? "col-span-2 md:col-span-1" : ""} ${
                on ? "border-[#c49a5b] bg-[#c49a5b] text-black" : "border-white/15 bg-white/5 text-white hover:border-[#c49a5b]/60"
              }`}
            >
              <div className="text-[13px] font-bold uppercase leading-tight tracking-wide">{t.label}</div>
              {t.hint && <div className={`text-xs ${on ? "text-black/70" : "text-white/55"}`}>{t.hint}</div>}
            </button>
          );
        })}
      </div>
      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-5 md:p-7">
        {tabs.map((t) => (
          <div key={t.id} hidden={t.id !== active}>{t.node}</div>
        ))}
      </div>
    </div>
  );
}
