"use client";

import { useState } from "react";

export default function PartnerToggle({ labelClass, fieldClass }: { labelClass: string; fieldClass: string }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <div className="sm:col-span-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-dashed border-[#c29642]/60 px-4 py-2 text-sm font-semibold text-[#e0b862] transition hover:bg-[#c29642]/10"
        >
          <span className="text-lg leading-none">+</span> პარტნიორის დამატება
        </button>
      </div>
    );
  }
  return (
    <div className="sm:col-span-2">
      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/60">
        <span>პარტნიორი</span>
        <button type="button" onClick={() => setOpen(false)} className="normal-case tracking-normal text-white/50 hover:text-white">
          ✕ მოხსნა
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>პარტნიორის სახელი<input name="partnerFirst" autoFocus autoComplete="off" className={fieldClass} /></label>
        <label className={labelClass}>პარტნიორის გვარი<input name="partnerLast" autoComplete="off" className={fieldClass} /></label>
      </div>
    </div>
  );
}
