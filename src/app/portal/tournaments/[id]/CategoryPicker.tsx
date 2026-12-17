"use client";
import Select from "@/components/Select";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export type Option = { id: string; number: number; name: string; group: string; meta: string; fee: number | null; format: string; done: boolean };

function Submit({ count, sum, cur }: { count: number; sum: number; cur: string }) {
  const t = useT();
  const { pending } = useFormStatus();
  return (
    <button
      disabled={count === 0 || pending}
      className="flex w-full items-center justify-between gap-3 rounded-xl bg-[#8B1E0F] px-5 py-3.5 text-white shadow-lg transition active:scale-[0.99] disabled:bg-neutral-300 disabled:shadow-none"
    >
      <span className="text-left text-sm leading-tight">
        {count === 0 ? t("მონიშნეთ კატეგორია") : <>{count} {t("კატეგორია")}<br /><b className="text-base tabular-nums">{sum}{cur}</b></>}
      </span>
      <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold">{pending ? <><LoaderCircle size={18} className="animate-spin" />{t("იგზავნება…")}</> : <>{t("რეგისტრაცია")}<ArrowRight size={18} /></>}</span>
    </button>
  );
}

// Step 2: tap categories; a sticky bar shows how many and the total.
export function CategoryPicker({
  options,
  cur,
  duoPartners,
}: {
  options: Option[];
  cur: string;
  duoPartners: { id: string; name: string }[];
}) {
  const t = useT();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const chosen = options.filter((o) => picked.has(o.id));
  // Fees are per dancer: couples and duos pay for two.
  const heads = (o: Option) => (o.format === "COUPLE" || o.format === "DUO" ? 2 : 1);
  const sum = chosen.reduce((s, o) => s + (o.fee ?? 0) * heads(o), 0);
  const needPro = chosen.some((o) => o.format === "PROAM");
  const needDuo = chosen.some((o) => o.format === "DUO");
  const groups = [...new Set(options.map((o) => o.group))];
  const input = "mt-1 w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-[16px] outline-none focus:border-[#8B1E0F]";

  return (
    <div>
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={g}>
            <div className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#8B1E0F]">{g}</div>
            <div className="space-y-2">
              {options.filter((o) => o.group === g).map((o) => {
                const on = picked.has(o.id);
                return (
                  <label
                    key={o.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 transition ${
                      o.done ? "cursor-default border-green-200 bg-green-50" : on ? "border-[#8B1E0F] bg-[#8B1E0F]/[0.06] ring-1 ring-[#8B1E0F]" : "border-neutral-200 bg-white active:bg-neutral-50"
                    }`}
                  >
                    <input type="checkbox" name="cat" value={o.id} checked={on} disabled={o.done} onChange={() => toggle(o.id)} className="sr-only" />
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${o.done ? "border-green-600 bg-green-600 text-white" : on ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-300 text-transparent"}`}><Check size={15} strokeWidth={3} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium leading-snug text-neutral-900">{o.name}</span>
                      <span className="block text-xs text-neutral-500">{o.done ? t("უკვე დარეგისტრირებულია") : o.meta}</span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="block text-[15px] font-semibold text-neutral-900">{o.fee != null ? `${o.fee * heads(o)}${cur}` : ""}</span>
                      {o.fee != null && heads(o) > 1 && <span className="block text-[11px] text-neutral-500">{o.fee}{cur} × 2</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {needPro && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <label className="block text-sm font-medium text-neutral-800">{t("Pro-Am: პროფესიონალი პარტნიორი")}</label>
          <input name="proName" required placeholder={t("სახელი გვარი")} className={input} />
        </div>
      )}
      {needDuo && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <label className="block text-sm font-medium text-neutral-800">{t("დუეტი: მეორე ათლეტი")}</label>
          <Select name="duoPartner" required defaultValue="" className={input}>
            <option value="">{t("— აირჩიეთ —")}</option>
            {duoPartners.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </div>
      )}

      {chosen.length > 0 ? (
        <div className="sticky bottom-[calc(90px+env(safe-area-inset-bottom))] z-10 mt-5 md:bottom-4">
          <Submit count={chosen.length} sum={sum} cur={cur} />
        </div>
      ) : (
        <p className="mt-4 text-center text-xs text-neutral-400">{t("შეეხეთ კატეგორიას მოსანიშნად")}</p>
      )}
    </div>
  );
}
