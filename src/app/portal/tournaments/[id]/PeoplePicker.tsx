"use client";

import { matchesAll } from "@/lib/textMatch";
import Link from "next/link";
import { useMemo, useState } from "react";
import { HeartHandshake, Search, User } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export type Person = { key: string; name: string; sub: string; kind: "solo" | "couple"; count: number; photos: (string | null)[]; disabled?: boolean };

// Step 1: tap the athlete or couple to register (searchable, two tabs).
export function PeoplePicker({ people, selected }: { people: Person[]; selected: string }) {
  const t = useT();
  const sel = people.find((p) => p.key === selected);
  const hasCouples = people.some((p) => p.kind === "couple");
  const [kind, setKind] = useState<"solo" | "couple">(sel?.kind ?? (hasCouples ? "couple" : "solo"));
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return people.filter((p) => p.kind === kind && matchesAll(s, [p.name]));
  }, [people, kind, q]);
  const n = (k: "solo" | "couple") => people.filter((p) => p.kind === k && !p.disabled).length;

  const tab = (k: "solo" | "couple", label: string, Icon: typeof User) => (
    <button
      type="button"
      onClick={() => setKind(k)}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${kind === k ? "bg-white text-[#8B1E0F] shadow-sm" : "text-neutral-600"}`}
    >
      <Icon size={16} />
      {label}
      <span className={`rounded-full px-1.5 text-[11px] ${kind === k ? "bg-[#8B1E0F]/10" : "bg-white/70"}`}>{n(k)}</span>
    </button>
  );

  return (
    <div>
      <div className="flex gap-1 rounded-xl bg-neutral-200/70 p-1">
        {tab("couple", t("წყვილები"), HeartHandshake)}
        {tab("solo", t("სოლო"), User)}
      </div>
      <div className="relative mt-3">
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("ძებნა სახელით…")}
          className="w-full rounded-xl border border-neutral-300 bg-white py-3 pl-11 pr-4 text-[16px] outline-none focus:border-[#8B1E0F]"
        />
      </div>
      <div className="mt-3 max-h-[46vh] divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200 bg-white">
        {list.length === 0 && <p className="p-4 text-center text-sm text-neutral-500">{n(kind) ? t("ვერ მოიძებნა") : kind === "couple" ? t("კლუბს აქტიური წყვილი არ ჰყავს") : t("კლუბს ათლეტი არ ჰყავს")}</p>}
        {list.map((p) => {
          const on = p.key === selected;
          const names = p.name.split(" & ");
          const avatar = (
            <span className="flex shrink-0 -space-x-2.5">
              {(p.photos.length === 1 && names.length === 2 && p.photos[0] ? [p.photos[0]] : names.map((_, i) => p.photos[i] ?? null)).map((src, i) =>
                src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={src} alt="" className={`h-11 w-11 rounded-full object-cover ring-2 ${on ? "ring-[#f7ebe9]" : "ring-white"}`} />
                ) : (
                  <span key={i} className={`flex h-11 w-11 items-center justify-center rounded-full text-[15px] font-bold ring-2 ${on ? "ring-[#f7ebe9]" : "ring-white"} ${i ? "bg-[#c49a5b] text-white" : on ? "bg-[#8B1E0F] text-white" : "bg-neutral-100 text-neutral-600"}`}>
                    {names[i]?.trim().charAt(0)}
                  </span>
                ),
              )}
            </span>
          );
          if (p.disabled) {
            return (
              <div key={p.key} className="flex items-center gap-3 bg-neutral-50/60 px-4 py-3 opacity-80">
                <span className="grayscale">{avatar}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium leading-snug text-neutral-600">{p.name}</span>
                  <span className="block text-xs text-amber-700">{p.sub}</span>
                </span>
                <Link href="/portal/partnerships" className="shrink-0 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-neutral-700">{t("დაწყვილება")}</Link>
              </div>
            );
          }
          return (
            <Link
              key={p.key}
              href={`?who=${encodeURIComponent(p.key)}#cats`}
              scroll={false}
              className={`flex items-center gap-3 px-4 py-3 transition active:bg-neutral-100 ${on ? "bg-[#8B1E0F]/[0.07]" : "hover:bg-neutral-50"}`}
            >
              {avatar}
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium leading-snug text-neutral-900">{p.name}</span>
                <span className="block text-xs text-neutral-500">{p.sub}</span>
              </span>
              {p.count > 0 && <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800">✓ {p.count}</span>}
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-[#8B1E0F] bg-[#8B1E0F]" : "border-neutral-300"}`}>
                {on && <span className="h-2 w-2 rounded-full bg-white" />}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
