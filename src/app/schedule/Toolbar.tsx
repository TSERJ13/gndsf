"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

type Tab = { k: string; l: string; n: number };
type Day = { k: string; label: string };
type Sel = { tab: string; view: string; day: string };

// Tabs, date chips and list/calendar toggle of the public schedule. Client-side
// navigation without scroll reset, instant highlight of the tapped item, and the
// active tab / date is kept centred in its horizontally scrollable strip.
export default function Toolbar({ tab, view, day, tabs, days }: { tab: string; view: string; day: string; tabs: Tab[]; days: Day[] }) {
  const t = useT();
  const [opt, setOpt] = useState<Sel | null>(null);
  const cur: Sel = opt ?? { tab, view, day };
  useEffect(() => setOpt(null), [tab, view, day]);

  const href = (o: Partial<Sel>) => {
    const n = { ...cur, ...o };
    const u = new URLSearchParams({ tab: n.tab, view: n.view });
    if (n.day) u.set("day", n.day);
    return `?${u.toString()}`;
  };
  const go = (o: Partial<Sel>) => () => setOpt({ ...cur, ...o });

  const tabsRef = useRef<HTMLElement>(null);
  const daysRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    for (const box of [tabsRef.current, daysRef.current]) {
      const el = box?.querySelector<HTMLElement>('[data-active="true"]');
      if (!box || !el) continue;
      box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
    }
  }, [cur.tab, cur.day]);

  const chip = (on: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors sm:px-3.5 sm:text-sm ${on ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 bg-white text-neutral-700"}`;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
      <nav ref={tabsRef} className="relative flex w-full gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1 [scrollbar-width:none] sm:w-auto [&::-webkit-scrollbar]:hidden">
        {tabs.map((tx) => (
          <Link key={tx.k} href={href({ tab: tx.k })} scroll={false} onClick={go({ tab: tx.k })} data-active={cur.tab === tx.k} className={`flex shrink-0 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors sm:grow-0 sm:px-4 sm:text-sm ${cur.tab === tx.k ? "bg-white text-[#7a1620] shadow-sm" : "text-neutral-500"}`}>
            {t(tx.l)}
            {tx.n > 0 && <span className="rounded-full bg-neutral-200/70 px-1.5 text-[11px]">{tx.n}</span>}
          </Link>
        ))}
      </nav>

      {days.length > 1 && (
        <div ref={daysRef} className="relative flex min-w-0 max-w-full gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {cur.view !== "cal" && <Link href={href({ day: "" })} scroll={false} onClick={go({ day: "" })} data-active={!cur.day} className={chip(!cur.day)}>{t("ყველა")}</Link>}
          {days.map((d) => (
            <Link key={d.k} href={href({ day: d.k })} scroll={false} onClick={go({ day: d.k })} data-active={cur.day === d.k} className={chip(cur.day === d.k)}>{d.label}</Link>
          ))}
        </div>
      )}

      <div className="grid w-full grid-cols-2 rounded-xl border border-neutral-200 bg-white p-1 text-center text-sm font-semibold shadow-sm sm:ml-auto sm:inline-grid sm:w-auto">
        {([["list", t("☰ სია")], ["cal", t("▦ კალენდარი")]] as const).map(([v, l]) => (
          <Link key={v} href={href({ view: v })} scroll={false} onClick={go({ view: v })} className={`rounded-md px-4 py-1.5 transition-colors ${cur.view === v ? "bg-[#7a1620] text-white" : "text-neutral-600"}`}>{l}</Link>
        ))}
      </div>
    </div>
  );
}
