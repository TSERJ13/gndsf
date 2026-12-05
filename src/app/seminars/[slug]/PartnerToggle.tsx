"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";

export default function PartnerToggle({ labelClass, fieldClass }: { labelClass: string; fieldClass: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <div className="sm:col-span-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-dashed border-[#c29642]/60 px-4 py-2 text-sm font-semibold text-[#e0b862] transition hover:bg-[#c29642]/10"
        >
          <span className="text-lg leading-none">+</span>{" "}{t("პარტნიორის დამატება")}
        </button>
      </div>
    );
  }
  return (
    <div className="sm:col-span-2">
      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/60">
        <span>{t("პარტნიორი")}</span>
        <button type="button" onClick={() => setOpen(false)} className="normal-case tracking-normal text-white/50 hover:text-white">
          {t("✕ მოხსნა")}
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>{t("პარტნიორის სახელი")}<input name="partnerFirst" autoFocus autoComplete="off" className={fieldClass} /></label>
        <label className={labelClass}>{t("პარტნიორის გვარი")}<input name="partnerLast" autoComplete="off" className={fieldClass} /></label>
      </div>
    </div>
  );
}
