"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/i18n/client";

// Delete button with a styled confirmation dialog (no browser popup). Submits the
// surrounding form on confirm; optional formAction lets it live inside another form.
export default function DeleteButton({
  message, action, label = "წაშლა", title, className = "", icon = false,
}: {
  message: string;
  action?: (fd: FormData) => void | Promise<void>;
  label?: React.ReactNode;
  title?: string;
  className?: string;
  icon?: boolean; // compact round "×" button
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const confirm = () => {
    setOpen(false);
    const b = btn.current;
    if (b?.form) b.form.requestSubmit(b);
  };

  return (
    <>
      <button
        ref={btn}
        type="submit"
        formAction={action}
        title={title ?? t("წაშლა")}
        aria-label={title ?? t("წაშლა")}
        onClick={(e) => { e.preventDefault(); setOpen(true); }}
        className={
          icon
            ? `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-red-200 bg-white text-red-600 transition hover:border-red-600 hover:bg-red-600 hover:text-white ${className}`
            : `rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition hover:border-red-300 hover:bg-red-50 ${className}`
        }
      >
        {icon ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
        ) : typeof label === "string" ? t(label) : label}
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
            </div>
            <h3 className="text-center text-base font-semibold text-neutral-900">{t("ნამდვილად გსურთ წაშლა?")}</h3>
            <p className="mt-1.5 text-center text-sm text-neutral-500">{message}</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button ref={cancel} type="button" onClick={() => setOpen(false)} className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50">{t("გაუქმება")}</button>
              <button type="button" onClick={confirm} className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">{t("დიახ, წაშლა")}</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
