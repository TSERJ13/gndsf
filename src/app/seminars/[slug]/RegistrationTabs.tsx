"use client";

import { useState, type ReactNode } from "react";

export type Tab = { id: string; label: string; hint?: string; node: ReactNode };

export default function RegistrationTabs({ tabs, initial }: { tabs: Tab[]; initial?: string }) {
  const [active, setActive] = useState(tabs.some((t) => t.id === initial) ? initial! : tabs[0].id);
  return (
    <div>
      <div role="tablist" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={on}
              type="button"
              onClick={() => setActive(t.id)}
              className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                on ? "border-[#c49a5b] bg-[#c49a5b] text-black" : "border-white/15 bg-white/5 text-white hover:border-[#c49a5b]/60"
              }`}
            >
              <div className="text-sm font-bold uppercase tracking-wider">{t.label}</div>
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
