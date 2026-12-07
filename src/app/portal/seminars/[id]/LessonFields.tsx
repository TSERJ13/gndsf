"use client";

import { useState } from "react";

type Row = { s: string; e: string };

const FIELD = "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-[#7a1620] focus:ring-2 focus:ring-[#7a1620]/15";

// "YYYY-MM-DDTHH:mm" is Tbilisi wall-clock time; arithmetic is done as if it were UTC so it round-trips unchanged.
const add = (v: string, min: number) => {
  const d = new Date(`${v}:00Z`);
  return Number.isNaN(+d) ? "" : new Date(+d + min * 60_000).toISOString().slice(0, 16);
};
const diff = (a: string, b: string) => (new Date(`${b}:00Z`).getTime() - new Date(`${a}:00Z`).getTime()) / 60_000;

// Lesson count stepper + one start/end pair per lesson. Posts `lessons`, `ls_i`, `le_i`.
export default function LessonFields({ initial, lessons }: { initial: Row[]; lessons: number }) {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: Math.max(1, lessons) }, (_, i) => initial[i] ?? { s: "", e: "" }));

  const resize = (n: number) => {
    n = Math.min(20, Math.max(1, n));
    setRows((cur) => {
      if (n <= cur.length) return cur.slice(0, n);
      const next = [...cur];
      while (next.length < n) {
        const prev = next[next.length - 1];
        const len = prev?.s && prev?.e && diff(prev.s, prev.e) > 0 ? diff(prev.s, prev.e) : 45;
        next.push(prev?.e ? { s: prev.e, e: add(prev.e, len) } : { s: "", e: "" });
      }
      return next;
    });
  };
  const set = (i: number, k: keyof Row, v: string) => setRows((cur) => cur.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  return (
    <div className="space-y-3">
      <input type="hidden" name="lessons" value={rows.length} />
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-wider text-neutral-500">გაკვეთილების რაოდენობა</div>
          <div className="text-xs text-neutral-400">ფასი და ცხრილი ამის მიხედვით ითვლება</div>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-neutral-300 bg-white p-1">
          <button type="button" onClick={() => resize(rows.length - 1)} disabled={rows.length <= 1} aria-label="ნაკლები" className="flex h-8 w-8 items-center justify-center rounded-full text-lg leading-none text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-30">−</button>
          <span className="w-8 text-center text-base font-semibold tabular-nums">{rows.length}</span>
          <button type="button" onClick={() => resize(rows.length + 1)} disabled={rows.length >= 20} aria-label="მეტი" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#7a1620] text-lg leading-none text-white transition hover:bg-[#5e1019] disabled:opacity-30">+</button>
        </div>
      </div>
      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li key={i} className="grid items-end gap-2 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3 sm:grid-cols-[auto_1fr_1fr]">
            <span className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#7a1620]/10 text-sm font-semibold text-[#7a1620] sm:flex">{i + 1}</span>
            <label className="text-xs uppercase tracking-wider text-neutral-500">
              <span className="sm:hidden">გაკვეთილი {i + 1} · </span>დაწყება
              <input name={`ls_${i}`} type="datetime-local" value={r.s} onChange={(e) => set(i, "s", e.target.value)} className={FIELD} />
            </label>
            <label className="text-xs uppercase tracking-wider text-neutral-500">დასრულება
              <input name={`le_${i}`} type="datetime-local" value={r.e} onChange={(e) => set(i, "e", e.target.value)} className={FIELD} />
            </label>
          </li>
        ))}
      </ol>
    </div>
  );
}
