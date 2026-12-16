"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";

type Opt = { value: string; label: string };
export type Filters = { q: string; club: string; city: string; cat: string; pair: string; docs: string; status: string };

const sel =
  "h-10 min-w-0 rounded-xl border border-neutral-300 bg-white px-3 text-[13.5px] text-neutral-800 outline-none focus:border-[#8B1E0F]";

export default function FilterBar({
  values,
  clubs,
  cities,
  categories,
  showClub,
}: {
  values: Filters;
  clubs: Opt[];
  cities: string[];
  categories: Opt[];
  showClub: boolean;
}) {
  const [more, setMore] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(values.q);
  const first = useRef(true);

  function go(next: Partial<Filters>) {
    const f = { ...values, q, ...next };
    const sp = new URLSearchParams();
    (Object.keys(f) as (keyof Filters)[]).forEach((k) => f[k] && sp.set(k, f[k]));
    start(() => router.replace(sp.toString() ? `${path}?${sp}` : path));
  }

  // debounce the text search
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => go({ q }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = values.q || values.club || values.city || values.cat || values.pair || values.docs;
  const extra = [values.club, values.city, values.cat, values.pair, values.docs].filter(Boolean).length;

  return (
    <div className={`mt-4 transition-opacity ${pending ? "opacity-70" : ""}`}>
    <div className="flex items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ძებნა: სახელი, GID…"
          className="h-10 w-full rounded-xl border border-neutral-300 bg-white pl-9 pr-3 text-[13.5px] outline-none focus:border-[#8B1E0F]"
        />
      </div>
      <button
        type="button"
        onClick={() => setMore(!more)}
        aria-expanded={more}
        className={`relative flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[13.5px] font-semibold md:hidden ${more || extra ? "border-[#8B1E0F] text-[#8B1E0F]" : "border-neutral-300 text-neutral-700"}`}
      >
        <SlidersHorizontal size={16} />
        ფილტრი
        {extra > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#8B1E0F] px-1 text-[11px] font-bold text-white">{extra}</span>}
      </button>
    </div>
    <div className={`mt-2 grid-cols-2 gap-2 md:flex md:flex-wrap ${more ? "grid" : "hidden"}`}>
      {showClub && (
        <select value={values.club} onChange={(e) => go({ club: e.target.value })} className={sel}>
          <option value="">ყველა სტუდია</option>
          {clubs.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      )}
      {showClub && (
        <select value={values.city} onChange={(e) => go({ city: e.target.value })} className={sel}>
          <option value="">ყველა ქალაქი</option>
          {cities.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      )}
      <select value={values.cat} onChange={(e) => go({ cat: e.target.value })} className={sel}>
        <option value="">ყველა კატეგორია</option>
        {categories.map((c) => (
          <option key={c.value} value={c.value}>{c.label}</option>
        ))}
      </select>
      <select value={values.pair} onChange={(e) => go({ pair: e.target.value })} className={sel}>
        <option value="">წყვილი და სოლო</option>
        <option value="couple">მხოლოდ წყვილში</option>
        <option value="solo">მხოლოდ სოლო</option>
      </select>
      <select value={values.docs} onChange={(e) => go({ docs: e.target.value })} className={sel}>
        <option value="">ყველა დოკუმენტი</option>
        <option value="none">დოკუმენტი არ აქვს</option>
        <option value="unchecked">არაა შემოწმებული</option>
        <option value="verified">შემოწმებულია</option>
        <option value="mismatch">არ ემთხვევა</option>
      </select>
      {active && (
        <button
          type="button"
          onClick={() => {
            setQ("");
            start(() => router.replace(values.status ? `${path}?status=${values.status}` : path));
          }}
          className="inline-flex h-10 items-center gap-1 rounded-xl px-3 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/10"
        >
          <X size={14} /> გასუფთავება
        </button>
      )}
    </div>
    </div>
  );
}
