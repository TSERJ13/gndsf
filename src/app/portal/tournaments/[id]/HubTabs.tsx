"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

// Tabs of the club's tournament page. Every panel is on the page already;
// switching only shows another one (and updates ?tab= in the address).
const Ctx = createContext<{ tab: string; set: (t: string) => void }>({ tab: "", set: () => {} });

export function HubTabs({ initial, children }: { initial: string; children: ReactNode }) {
  const [tab, setTab] = useState(initial);
  const set = (t: string) => {
    setTab(t);
    const u = new URL(window.location.href);
    u.searchParams.set("tab", t);
    u.searchParams.delete("ok");
    u.searchParams.delete("error");
    window.history.replaceState(null, "", u.toString());
  };
  return <Ctx.Provider value={{ tab, set }}>{children}</Ctx.Provider>;
}

export function HubNav({ tabs }: { tabs: { key: string; label: string }[] }) {
  const { tab, set } = useContext(Ctx);
  return (
    <nav className="sticky top-2 z-20 flex gap-1 rounded-2xl border border-neutral-200 bg-white/95 p-1 shadow-sm backdrop-blur">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => set(t.key)}
          className={`min-w-0 flex-1 truncate rounded-xl px-2 py-2.5 text-center text-[13px] md:text-[14px] ${tab === t.key ? "bg-[#8B1E0F] font-bold text-white shadow-sm" : "font-semibold text-neutral-600 hover:bg-neutral-50"}`}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}

export function HubPanel({ name, children }: { name: string; children: ReactNode }) {
  const { tab } = useContext(Ctx);
  return <div className={tab === name ? "space-y-6" : "hidden"}>{children}</div>;
}
