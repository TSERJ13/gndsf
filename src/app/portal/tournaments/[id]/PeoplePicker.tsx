"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type Person = { key: string; name: string; sub: string; kind: "solo" | "couple"; count: number };

// Step 1: tap the athlete or couple to register (searchable, two tabs).
export function PeoplePicker({ people, selected }: { people: Person[]; selected: string }) {
  const sel = people.find((p) => p.key === selected);
  const hasCouples = people.some((p) => p.kind === "couple");
  const [kind, setKind] = useState<"solo" | "couple">(sel?.kind ?? (hasCouples ? "couple" : "solo"));
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return people.filter((p) => p.kind === kind && (!s || p.name.toLowerCase().includes(s)));
  }, [people, kind, q]);
  const n = (k: "solo" | "couple") => people.filter((p) => p.kind === k).length;

  const tab = (k: "solo" | "couple", label: string) => (
    <button
      type="button"
      onClick={() => setKind(k)}
      className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${kind === k ? "bg-white text-[#8B1E0F] shadow-sm" : "text-neutral-600"}`}
    >
      {label} <span className="text-xs font-normal opacity-60">{n(k)}</span>
    </button>
  );

  return (
    <div>
      <div className="flex gap-1 rounded-xl bg-neutral-200/70 p-1">
        {tab("couple", "წყვილები")}
        {tab("solo", "სოლო")}
      </div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="ძებნა სახელით…"
        className="mt-3 w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-[16px] outline-none focus:border-[#8B1E0F]"
      />
      <div className="mt-3 max-h-[46vh] divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200 bg-white">
        {list.length === 0 && <p className="p-4 text-center text-sm text-neutral-500">{n(kind) ? "ვერ მოიძებნა" : kind === "couple" ? "კლუბს აქტიური წყვილი არ ჰყავს" : "კლუბს ათლეტი არ ჰყავს"}</p>}
        {list.map((p) => {
          const on = p.key === selected;
          return (
            <Link
              key={p.key}
              href={`?who=${encodeURIComponent(p.key)}#cats`}
              scroll={false}
              className={`flex items-center gap-3 px-4 py-3 transition active:bg-neutral-100 ${on ? "bg-[#8B1E0F]/[0.07]" : "hover:bg-neutral-50"}`}
            >
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-[#8B1E0F] bg-[#8B1E0F]" : "border-neutral-300"}`}>
                {on && <span className="h-2 w-2 rounded-full bg-white" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium leading-snug text-neutral-900">{p.name}</span>
                <span className="block text-xs text-neutral-500">{p.sub}</span>
              </span>
              {p.count > 0 && <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800">✓ {p.count}</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
