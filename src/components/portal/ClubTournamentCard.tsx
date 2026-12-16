"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, FileText } from "lucide-react";
import ShareButton from "./ShareButton";

export type CardRow = { id: string; day: string | null; dayLabel: string; time: string | null; catName: string; start: number | null; personKey: string; name: string; place: string | null };
export type CardData = {
  id: string;
  name: string;
  when: string;
  where: string;
  daysLeft: number;
  finished: boolean;
  cur: string;
  total: number;
  collected: number;
  due: number;
  regCount: number;
  rows: CardRow[];
  people: { key: string; name: string; count: number; fee: number; paid: boolean; text: string }[];
  results: CardRow[];
  allText: string;
};

const TABS = [
  { key: "schedule", label: "გრაფიკი" },
  { key: "entries", label: "სია" },
  { key: "results", label: "შედეგები" },
] as const;

export default function ClubTournamentCard({ d }: { d: CardData }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>(d.finished && d.results.length ? "results" : "schedule");
  const textFor = (k: string) => d.people.find((p) => p.key === k)?.text ?? "";
  const days = [...new Set(d.rows.map((r) => r.dayLabel))];
  const pct = d.total ? Math.round((d.collected / d.total) * 100) : 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b border-neutral-100 px-4 py-3.5">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B1E0F]">ჩემი ტურნირი · {d.when}</div>
          <Link href={`/portal/tournaments/${d.id}`} className="block truncate text-[16px] font-bold text-neutral-900">{d.name}</Link>
          <div className="truncate text-[12px] text-neutral-500">{d.regCount} რეგისტრაცია · {d.where}</div>
        </div>
        {!d.finished && d.daysLeft > 0 && (
          <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">{d.daysLeft} დღე</span>
        )}
        {!d.finished && d.daysLeft <= 0 && <span className="shrink-0 rounded-full bg-[#8B1E0F] px-2.5 py-1 text-[11px] font-bold text-white">მიმდინარეობს</span>}
      </div>

      <div className="grid grid-cols-3 gap-2 px-4 pt-3">
        {[
          { v: d.total, l: "ჯამი", c: "text-neutral-900" },
          { v: d.collected, l: "შეგროვდა", c: "text-green-700" },
          { v: d.due, l: "ორგანიზატორს", c: d.due > 0 ? "text-[#8B1E0F]" : "text-neutral-900" },
        ].map((x) => (
          <div key={x.l} className="rounded-xl bg-neutral-50 py-2 text-center">
            <div className={`text-[16px] font-bold tabular-nums ${x.c}`}>{x.v}{d.cur}</div>
            <div className="text-[11px] text-neutral-500">{x.l}</div>
          </div>
        ))}
      </div>
      <div className="mx-4 mt-2.5 h-1.5 overflow-hidden rounded-full bg-neutral-100">
        <div className="h-full rounded-full bg-green-600" style={{ width: `${pct}%` }} />
      </div>

      <div className="mx-4 mt-3 flex gap-1 rounded-xl bg-neutral-100 p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`min-w-0 flex-1 truncate rounded-lg py-1.5 text-[12.5px] ${tab === t.key ? "bg-white font-bold text-neutral-900 shadow-sm" : "font-medium text-neutral-500"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "schedule" && (
        <div className="mt-2">
          {days.map((day) => (
            <div key={day}>
              <div className="px-4 pb-1 pt-2.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">{day}</div>
              {d.rows.filter((r) => r.dayLabel === day).map((r) => (
                <div key={r.id} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-2.5">
                  <div className="w-11 shrink-0 text-[14px] font-bold tabular-nums text-[#8B1E0F]">{r.time ?? "—"}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-semibold text-neutral-900">{r.name}</div>
                    <div className="truncate text-[11.5px] text-neutral-500">{r.catName}</div>
                  </div>
                  {r.start ? <span className="shrink-0 rounded bg-neutral-900 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">{r.start}</span> : null}
                  <ShareButton text={textFor(r.personKey)} title={d.name} />
                </div>
              ))}
            </div>
          ))}
          {d.rows.some((r) => !r.time) && (
            <p className="px-4 pt-2 text-[11.5px] text-neutral-400">დრო გამოჩნდება, როცა ორგანიზატორი გრაფიკს შეავსებს.</p>
          )}
        </div>
      )}

      {tab === "entries" && (
        <div className="mt-2">
          {d.people.map((p) => (
            <div key={p.key} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold text-neutral-900">{p.name}</div>
                <div className="text-[11.5px] text-neutral-500">{p.count} კატეგორია · {p.fee}{d.cur}</div>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${p.paid ? "bg-green-50 text-green-700" : "bg-neutral-100 text-neutral-500"}`}>{p.paid ? "მოიტანა" : "არ მოუტანია"}</span>
              <ShareButton text={p.text} title={d.name} />
            </div>
          ))}
        </div>
      )}

      {tab === "results" && (
        <div className="mt-2">
          {d.results.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-neutral-500">შედეგები ტურნირის შემდეგ გამოჩნდება.</p>}
          {d.results.map((r) => (
            <div key={r.id} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-2.5">
              <span className={`flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full px-1 text-[12px] font-bold tabular-nums ${r.place === "1" ? "bg-[#d4a017] text-white" : r.place === "2" ? "bg-[#a7a9ac] text-white" : r.place === "3" ? "bg-[#b0703c] text-white" : "bg-neutral-100 text-neutral-700"}`}>{r.place}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold text-neutral-900">{r.name}</div>
                <div className="truncate text-[11.5px] text-neutral-500">{r.catName}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 border-t border-neutral-100 p-3">
        <a href={`/portal/competitions/${d.id}/report?type=schedule`} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#8B1E0F] py-2.5 text-[13px] font-bold text-white">
          <FileText size={16} />გრაფიკის PDF
        </a>
        <ShareButton text={d.allText} title={d.name} label="გაზიარება" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 py-2.5 text-[13px] font-bold text-neutral-800" />
        <Link href={`/portal/tournaments/${d.id}`} aria-label="ტურნირი" className="flex w-11 items-center justify-center rounded-xl border border-neutral-200 text-neutral-500">
          <ChevronRight size={18} />
        </Link>
      </div>
    </section>
  );
}
