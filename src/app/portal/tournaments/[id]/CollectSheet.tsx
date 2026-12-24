"use client";

import { matchesAll } from "@/lib/textMatch";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Banknote, Check, Search, X } from "lucide-react";
import { setCollected } from "../actions";
import { useT } from "@/lib/i18n/client";

export type Payer = {
  key: string; // athleteId|partnerId|side
  athleteId: string;
  partnerId: string | null;
  side: "athlete" | "partner";
  name: string;
  sub: string;
  amount: number;
  done: boolean;
};

// One button that opens a searchable list of everyone who owes a fee
// (each partner of a couple separately). Tap a row to mark it; saves in the
// background without reloading.
export default function CollectSheet({ competitionId, payers, cur }: { competitionId: string; payers: Payer[]; cur: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"todo" | "all" | "done">("todo");
  const [state, setState] = useState<Record<string, boolean>>(() => Object.fromEntries(payers.map((p) => [p.key, p.done])));
  const [, start] = useTransition();
  useEffect(() => setState(Object.fromEntries(payers.map((p) => [p.key, p.done]))), [payers]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const doneCount = payers.filter((p) => state[p.key]).length;
  const sum = payers.filter((p) => state[p.key]).reduce((s, p) => s + p.amount, 0);
  const total = payers.reduce((s, p) => s + p.amount, 0);
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return payers.filter((p) => (only === "all" ? true : only === "done" ? state[p.key] : !state[p.key]) && matchesAll(ql, [p.name]));
  }, [payers, q, only, state]);

  const toggle = (p: Payer) => {
    const next = !state[p.key];
    setState((s) => ({ ...s, [p.key]: next }));
    start(async () => {
      await setCollected(competitionId, p.athleteId, p.partnerId, p.side, next);
    });
  };

  const chip = (k: typeof only, label: string, n: number) => (
    <button
      type="button"
      onClick={() => setOnly(k)}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${only === k ? "bg-[#8B1E0F] text-white" : "border border-neutral-300 bg-white text-neutral-600"}`}
    >
      {label} <span className="tabular-nums opacity-70">{n}</span>
    </button>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-2xl bg-[#8B1E0F] px-4 py-3.5 text-left text-white shadow-sm active:scale-[0.99]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15"><Banknote size={20} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold">{t("ვინ მოიტანა თანხა")}</span>
          <span className="block text-[12.5px] text-white/75">{doneCount} / {payers.length} {t("მოიტანა ·")} {sum} / {total}{cur}</span>
        </span>
        <span className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-[13px] font-bold text-[#8B1E0F]">{t("მონიშვნა")}</span>
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[200] flex items-end justify-center md:items-center">
            <div className="absolute inset-0 bg-black/45" onClick={() => setOpen(false)} />
            <div className="relative flex h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl md:h-[80vh] md:rounded-3xl">
              <div className="px-4 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[18px] font-bold text-neutral-900">{t("ვინ მოიტანა თანხა")}</div>
                    <div className="text-[12.5px] text-neutral-500">{doneCount} / {payers.length} · {sum} / {total}{cur}</div>
                  </div>
                  <button type="button" onClick={() => setOpen(false)} aria-label={t("დახურვა")} className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
                    <X size={20} />
                  </button>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                  <div className="h-full rounded-full bg-green-600 transition-all" style={{ width: `${total ? Math.round((sum / total) * 100) : 0}%` }} />
                </div>
                <label className="mt-3 flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2.5 text-neutral-400">
                  <Search size={17} />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ძებნა სახელით…")} className="min-w-0 flex-1 bg-transparent text-[15px] text-neutral-900 outline-none" />
                </label>
                <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none]">
                  {chip("todo", t("არ მოუტანია"), payers.length - doneCount)}
                  {chip("done", t("მოიტანა"), doneCount)}
                  {chip("all", t("ყველა"), payers.length)}
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto border-t border-neutral-100 pb-[env(safe-area-inset-bottom)]">
                {list.map((p) => {
                  const on = state[p.key];
                  return (
                    <button key={p.key} type="button" onClick={() => toggle(p)} className="flex w-full items-center gap-3 border-b border-neutral-100 px-4 py-3 text-left active:bg-neutral-50">
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 transition ${on ? "border-green-600 bg-green-600 text-white" : "border-neutral-300 bg-white"}`}>
                        {on && <Check size={16} strokeWidth={3.5} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold leading-snug text-neutral-900">{p.name}</span>
                        <span className="block truncate text-[12px] text-neutral-500">{p.sub}</span>
                      </span>
                      <span className={`shrink-0 text-[14px] font-bold tabular-nums ${on ? "text-green-700" : "text-neutral-700"}`}>{p.amount}{cur}</span>
                    </button>
                  );
                })}
                {list.length === 0 && (
                  <div className="px-4 py-12 text-center text-[14px] text-neutral-500">{only === "todo" && !q ? t("ყველამ მოიტანა.") : t("ვერ მოიძებნა.")}</div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
