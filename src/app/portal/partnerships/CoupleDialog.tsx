"use client";

import { useEffect, useState } from "react";
import { HeartHandshake, Plus, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// "+ New couple" button that opens the form in a dialog (bottom sheet on phones).
export default function CoupleDialog({ defaultOpen = false, children }: { defaultOpen?: boolean; children: React.ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#8B1E0F] px-4 text-[14px] font-bold text-white hover:bg-[#741909]">
        <Plus size={18} strokeWidth={2.6} />
        {t("წყვილის შექმნა")}
      </button>
      {open && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-lg sm:rounded-3xl">
            <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-neutral-100 bg-white px-5 py-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><HeartHandshake size={18} /></span>
              <span className="flex-1 text-[16px] font-bold text-neutral-900">{t("ახალი წყვილის შექმნა")}</span>
              <button type="button" onClick={() => setOpen(false)} aria-label={t("დახურვა")} className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 pb-[calc(20px+env(safe-area-inset-bottom))]">{children}</div>
          </div>
        </div>
      )}
    </>
  );
}
