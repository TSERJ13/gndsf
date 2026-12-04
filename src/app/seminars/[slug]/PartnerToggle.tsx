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
    <label className={`${labelClass} sm:col-span-2`}>
      <span className="flex items-center justify-between">
        <span>პარტნიორი (სახელი გვარი)</span>
        <button type="button" onClick={() => setOpen(false)} className="normal-case text-white/50 hover:text-white">
          ✕ მოხსნა
        </button>
      </span>
      <input name="partner" autoFocus className={fieldClass} />
    </label>
  );
}
