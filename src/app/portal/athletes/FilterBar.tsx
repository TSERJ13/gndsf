"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";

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
  const t = useT();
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
    const tx = setTimeout(() => go({ q }), 350);
    return () => clearTimeout(tx);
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
          placeholder={t("ძებნა: სახელი, GID…")}
          className="h-10 w-full rounded-xl border border-neutral-300 bg-white pl-9 pr-3 text-[13.5px] outline-none focus:border-[#8B1E0F]"
        />
      </div>
      <button
        type="button"
        onClick={() => setMore(!more)}
        aria-expanded={more}
        className={`relative flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[13.5px] font-semibold ${more || extra ? "border-[#8B1E0F] text-[#8B1E0F]" : "border-neutral-300 text-neutral-700"}`}
      >
        <SlidersHorizontal size={16} />
        {t("ფილტრი")}
        {extra > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#8B1E0F] px-1 text-[11px] font-bold text-white">{extra}</span>}
      </button>
    </div>
    <div className={`mt-2 space-y-3 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm ${more ? "block" : "hidden"}`}>
      {showClub && (
        <select value={values.club} onChange={(e) => go({ club: e.target.value })} className={`${sel} w-full`}>
          <option value="">{t("ყველა სტუდია")}</option>
          {clubs.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      )}
      {showClub && (
        <select value={values.city} onChange={(e) => go({ city: e.target.value })} className={`${sel} w-full`}>
          <option value="">{t("ყველა ქალაქი")}</option>
          {cities.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      )}
      <ChipGroup label={t("კატეგორია")} value={values.cat} onChange={(v) => go({ cat: v })} options={categories} />
      <ChipGroup
        label={t("წყვილი / სოლო")}
        value={values.pair}
        onChange={(v) => go({ pair: v })}
        options={[
          { value: "couple", label: t("წყვილში") },
          { value: "solo", label: t("სოლო") },
        ]}
      />
      <ChipGroup
        label={t("დოკუმენტი")}
        value={values.docs}
        onChange={(v) => go({ docs: v })}
        options={[
          { value: "none", label: t("არ აქვს") },
          { value: "unchecked", label: t("არაა შემოწმებული") },
          { value: "verified", label: t("შემოწმებულია") },
          { value: "mismatch", label: t("არ ემთხვევა") },
        ]}
      />
      {active && (
        <button
          type="button"
          onClick={() => {
            setQ("");
            start(() => router.replace(values.status ? `${path}?status=${values.status}` : path));
          }}
          className="inline-flex h-10 items-center gap-1 rounded-xl px-3 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/10"
        >
          <X size={14} /> {t("გასუფთავება")}
        </button>
      )}
    </div>
    </div>
  );
}

// One filter as a row of tappable chips (tap again to clear).
function ChipGroup({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Opt[] }) {
  const t = useT();
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onChange("")}
          className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${!value ? "bg-[#8B1E0F] text-white" : "border border-neutral-200 bg-white text-neutral-600"}`}
        >
          {t("ყველა")}
        </button>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(value === o.value ? "" : o.value)}
            className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${value === o.value ? "bg-[#8B1E0F] text-white" : "border border-neutral-200 bg-white text-neutral-600"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
