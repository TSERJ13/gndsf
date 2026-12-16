"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export type CalItem = { id: string; name: string; date: string; city: string; href: string; mine?: boolean };

const ymd = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

// Month calendar with the month's tournaments listed underneath (dashboard style).
export default function WorkspaceCalendar({ items }: { items: CalItem[] }) {
  const t = useT();
  const now = new Date();
  const todayKey = ymd(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
  const [cur, setCur] = useState(() => new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1)));
  const [pick, setPick] = useState<string | null>(null);

  const year = cur.getUTCFullYear();
  const month = cur.getUTCMonth();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const offset = first === 0 ? 6 : first - 1;

  const byDay = new Map<string, CalItem[]>();
  for (const it of items) {
    const k = it.date.slice(0, 10);
    byDay.set(k, [...(byDay.get(k) ?? []), it]);
  }
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthItems = items.filter((it) => it.date.startsWith(prefix) && (!pick || it.date.startsWith(pick)));

  const MONTHS = [t("იანვარი"), t("თებერვალი"), t("მარტი"), t("აპრილი"), t("მაისი"), t("ივნისი"), t("ივლისი"), t("აგვისტო"), t("სექტემბერი"), t("ოქტომბერი"), t("ნოემბერი"), t("დეკემბერი")];
  const SHORT = [t("იან"), t("თებ"), t("მარ"), t("აპრ"), t("მაი"), t("ივნ"), t("ივლ"), t("აგვ"), t("სექ"), t("ოქტ"), t("ნოე"), t("დეკ")];
  const wd = [t("ორშ"), t("სამ"), t("ოთხ"), t("ხუთ"), t("პარ"), t("შაბ"), t("კვი")];
  const title = `${MONTHS[month]} ${year}`;
  const mon = (d: Date) => SHORT[d.getUTCMonth()];
  const go = (n: number) => {
    setPick(null);
    setCur(new Date(Date.UTC(year, month + n, 1)));
  };
  const daysTo = (k: string) => Math.round((Date.parse(`${k}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`)) / 86400000);

  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 px-4 py-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
          <CalendarDays size={19} />
        </span>
        <h2 className="min-w-0 flex-1 text-[15px] font-bold text-neutral-900">{t("კალენდარი")}</h2>
        <Link href="/calendar" className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-[#8B1E0F]">
          {t("სრულად")}
          <ChevronRight size={15} />
        </Link>
      </div>

      <div className="border-t border-neutral-100 px-4 pb-3 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" onClick={() => go(-1)} aria-label="‹" className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100">
            <ChevronLeft size={18} />
          </button>
          <div className="text-[14px] font-bold capitalize text-neutral-900">{title}</div>
          <button type="button" onClick={() => go(1)} aria-label="›" className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100">
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="grid grid-cols-7 text-center">
          {wd.map((n) => (
            <div key={n} className="pb-1 text-[10.5px] font-semibold uppercase text-neutral-400">{n}</div>
          ))}
          {Array.from({ length: offset }, (_, i) => <div key={`e${i}`} />)}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const d = i + 1;
            const k = `${prefix}-${String(d).padStart(2, "0")}`;
            const has = byDay.get(k);
            const mine = has?.some((x) => x.mine);
            const today = k === todayKey;
            const sel = pick === k;
            return (
              <div key={k} className="flex justify-center py-0.5">
                <button
                  type="button"
                  disabled={!has}
                  onClick={() => setPick(sel ? null : k)}
                  title={has?.map((x) => x.name).join(", ")}
                  className={`relative flex h-9 w-9 items-center justify-center rounded-full text-[13px] tabular-nums transition-colors ${
                    has
                      ? mine
                        ? "bg-[#8B1E0F] font-bold text-white"
                        : "bg-[#8B1E0F]/10 font-bold text-[#8B1E0F] hover:bg-[#8B1E0F]/20"
                      : today
                        ? "font-bold text-neutral-900 ring-1 ring-inset ring-neutral-300"
                        : "text-neutral-600"
                  } ${sel ? "ring-2 ring-[#8B1E0F] ring-offset-1" : ""}`}
                >
                  {d}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {monthItems.length === 0 ? (
        <p className="border-t border-neutral-100 px-4 py-4 text-center text-[12.5px] text-neutral-400">{t("ამ თვეში ტურნირები არ არის")}</p>
      ) : (
        monthItems.map((it) => {
          const d = new Date(it.date);
          const n = daysTo(it.date.slice(0, 10));
          return (
            <Link key={it.id} href={it.href} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-2.5 transition-colors hover:bg-neutral-50 active:bg-neutral-50">
              <span className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl ${it.mine ? "bg-[#8B1E0F] text-white" : "bg-[#8B1E0F]/[0.08] text-[#8B1E0F]"}`}>
                <span className="text-[16px] font-black leading-none tabular-nums">{d.getUTCDate()}</span>
                <span className="mt-0.5 text-[9.5px] font-bold uppercase leading-none">{mon(d)}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-neutral-900">{it.name}</span>
                <span className="block truncate text-[11.5px] text-neutral-500">
                  {t(it.city)}
                  {n >= 0 ? ` · ${n === 0 ? t("დღეს") : n === 1 ? t("ხვალ") : `${n} ${t("დღეში")}`}` : ` · ${t("დასრულდა")}`}
                </span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-neutral-300" />
            </Link>
          );
        })
      )}
    </section>
  );
}
