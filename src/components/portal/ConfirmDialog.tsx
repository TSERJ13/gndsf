"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// Our own confirmation window (no browser alert/confirm). Shows an error inside
// the same window when the action could not be done.
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  busy,
  error,
  danger = true,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  error?: string | null;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useT();
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open, busy, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[400] flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div role="alertdialog" aria-modal className="w-full rounded-t-3xl bg-white p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-md sm:rounded-3xl sm:pb-5">
        <div className="flex items-start gap-3">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${error ? "bg-amber-50 text-amber-600" : danger ? "bg-red-50 text-red-600" : "bg-[#8B1E0F]/10 text-[#8B1E0F]"}`}>
            {error || !danger || confirmLabel ? <AlertTriangle size={21} /> : <Trash2 size={20} />}
          </span>
          <div className="min-w-0 pt-0.5">
            <h3 className="text-[16px] font-bold leading-snug text-neutral-900">{error ? t("ვერ მოხერხდა") : title ?? t("დარწმუნებული ხართ?")}</h3>
            <p className="mt-1 text-[13.5px] leading-relaxed text-neutral-600">{error ?? message}</p>
          </div>
        </div>
        <div className="mt-5 flex gap-2">
          {error ? (
            <button type="button" onClick={onClose} className="h-11 flex-1 rounded-xl bg-neutral-900 text-[14px] font-semibold text-white hover:bg-neutral-800">
              {t("გასაგებია")}
            </button>
          ) : (
            <>
              <button type="button" onClick={onClose} disabled={busy} className="h-11 flex-1 rounded-xl border border-neutral-200 bg-white text-[14px] font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50">
                {t("გაუქმება")}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={busy}
                className={`h-11 flex-1 rounded-xl text-[14px] font-semibold text-white disabled:opacity-60 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-[#8B1E0F] hover:bg-[#741909]"}`}
              >
                {busy ? "…" : confirmLabel ?? t("დიახ, წაშლა")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
