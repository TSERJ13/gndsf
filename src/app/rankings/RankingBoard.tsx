"use client";

import { useState } from "react";
import Link from "next/link";
import { AthletePhoto, CouplePhoto } from "@/components/Photo";
import { useT } from "@/lib/i18n/client";
import { TEN_DANCE } from "@/lib/tenDance";

export type Person = { firstName: string; lastName: string; photoUrl: string | null; gender: string | null };
export type RankRow = {
  id: string;
  cat: string;
  disc: string;
  fmt: string;
  position: number;
  prev?: number | null; // undefined: no movement to show
  points: number;
  club: string;
  href: string;
  couple?: { photoUrl: string | null; leader: Person; follower: Person };
  athlete?: Person;
};
export type Option = { key: string; label: string };
export type Filter = { fmt: string; disc: string; cat: string };

const fmtPoints = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const fullName = (p: Person) => `${p.firstName} ${p.lastName}`;
// gold / silver / bronze
const MEDAL = ["bg-[#c9a227] text-white", "bg-[#9aa1a9] text-white", "bg-[#b0713a] text-white"];

function Segmented({ options, value, onChange, label }: { options: Option[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-2xl bg-neutral-100 p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={`h-11 flex-1 rounded-xl px-3 text-[14px] font-bold transition-colors ${
            value === o.key ? "btn-red text-white shadow-sm" : "text-neutral-600"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// All rows arrive with the page, so switching filters is instant (no server round trip).
export default function RankingBoard({
  rows,
  formats,
  disciplines,
  categories,
  initial,
}: {
  rows: RankRow[];
  formats: Option[];
  disciplines: Option[];
  categories: Option[];
  initial: Filter;
}) {
  const t = useT();
  const [filter, setFilter] = useState(initial);
  const set = (patch: Partial<Filter>) => {
    const next = { ...filter, ...patch };
    if (next.fmt === "SOLO" && next.disc === TEN_DANCE) next.disc = "LATIN"; // couples only
    setFilter(next);
    // keep the address shareable without reloading
    window.history.replaceState(null, "", `/rankings?${new URLSearchParams(next)}`);
  };
  const list = rows.filter((r) => r.fmt === filter.fmt && r.disc === filter.disc && r.cat === filter.cat);

  return (
    <div className="mt-6">
      <div className="grid gap-2.5 md:grid-cols-2">
        <Segmented label={t("ფორმატი")} options={formats} value={filter.fmt} onChange={(fmt) => set({ fmt })} />
        <Segmented label={t("დისციპლინა")} options={disciplines.filter((d) => filter.fmt === "COUPLE" || d.key !== TEN_DANCE)} value={filter.disc} onChange={(disc) => set({ disc })} />
      </div>
      <div role="group" aria-label={t("ასაკი")} className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {categories.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={filter.cat === c.key}
            onClick={() => set({ cat: c.key })}
            className={`h-10 rounded-xl border text-[13px] font-bold transition-colors ${
              filter.cat === c.key ? "border-[#8B1520] bg-[#8B1520]/10 text-[#8B1520]" : "border-neutral-200 bg-white text-neutral-600"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-neutral-300 px-6 py-12 text-center text-sm text-neutral-500">
          {t("ამ ფილტრით რეიტინგი ცარიელია — შედეგები ჯერ არ არის შეყვანილი.")}
        </div>
      ) : (
        <ol className="mt-6 space-y-2.5">
          {list.map((r) => {
            const diff = r.prev == null ? null : r.prev - r.position;
            return (
              <li key={r.id}>
                <Link
                  href={r.href}
                  className={`flex items-center gap-2.5 rounded-2xl border bg-white p-3 shadow-sm transition active:scale-[0.99] md:gap-5 md:px-5 ${
                    r.position === 1 ? "border-[#c9a227]/60" : "border-neutral-200 hover:border-neutral-300"
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] font-black tabular-nums ${MEDAL[r.position - 1] ?? "bg-neutral-100 text-neutral-700"}`}>
                    {r.position}
                  </span>
                  <span className={`h-14 shrink-0 overflow-hidden rounded-xl [&_svg]:h-6 [&_svg]:w-6 [&>div]:gap-0 ${r.couple ? "w-16 md:w-[72px]" : "w-14"}`}>
                    {r.couple ? <CouplePhoto couple={r.couple} /> : r.athlete ? <AthletePhoto athlete={r.athlete} /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    {(r.couple ? [r.couple.leader, r.couple.follower] : r.athlete ? [r.athlete] : []).map((p, i) => (
                      <span key={i} className="block break-words text-[13px] font-bold leading-snug text-neutral-900 md:text-[16px]">{fullName(p)}</span>
                    ))}
                    {r.club && <span className="block truncate text-[12px] text-neutral-500">{r.club}</span>}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[18px] font-black leading-none tabular-nums text-[#8B1520]">{fmtPoints(r.points)}</span>
                    <span className="mt-0.5 block text-[10px] uppercase text-neutral-400">{t("ქულა")}</span>
                    {r.prev !== undefined && (
                      <span className={`block text-[11px] font-bold ${diff === null ? "text-[#b38234]" : diff > 0 ? "text-green-600" : diff < 0 ? "text-red-600" : "text-neutral-400"}`}>
                      {diff === null ? t("ახალი") : diff > 0 ? `▲ ${diff}` : diff < 0 ? `▼ ${-diff}` : "—"}
                    </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
