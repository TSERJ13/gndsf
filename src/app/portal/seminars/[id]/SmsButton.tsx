"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { sendParticipantSms } from "../actions";
import { useT } from "@/lib/i18n/client";

// Small chat icon next to a phone number → dialog to text that participant.
export default function SmsButton({ id, name, phone }: { id: string; name: string; phone: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    area.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function close() {
    setOpen(false);
    setMsg(null);
  }

  function send() {
    setMsg(null);
    start(async () => {
      const r = await sendParticipantSms(id, text);
      if (r.ok) {
        setText("");
        setMsg({ ok: true, text: t("SMS გაიგზავნა.") });
      } else setMsg({ ok: false, text: t(r.error ?? "შეცდომა.") });
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={t("SMS-ის გაგზავნა")}
        aria-label={`SMS — ${name}`}
        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2 text-[11.5px] font-semibold text-neutral-700 transition hover:border-[#7a1620] hover:text-[#7a1620]"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        SMS
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={close}>
          <div className="w-full max-w-md rounded-t-2xl bg-white p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:pb-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold">{t("SMS-ის გაგზავნა")}</h3>
                <p className="mt-0.5 truncate text-sm text-neutral-600">{name} · <span className="tabular-nums">{phone}</span></p>
              </div>
              <button type="button" onClick={close} aria-label={t("დახურვა")} className="text-2xl leading-none text-neutral-400 hover:text-neutral-700">×</button>
            </div>
            <textarea
              ref={area}
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 500))}
              rows={5}
              placeholder={t("შეტყობინების ტექსტი…")}
              className="mt-4 w-full rounded-lg border border-neutral-300 px-3 py-2 text-base outline-none focus:border-[#8B1E0F] sm:text-sm"
            />
            <div className="mt-1 text-right text-xs text-neutral-400">{text.length}{t("/500 · ქართული SMS: 70 სიმბოლო = 1 ნაწილი")}</div>
            {msg && (
              <p className={`mt-2 rounded px-3 py-2 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{msg.text}</p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={close} className="rounded-lg border border-neutral-300 px-4 py-2 text-sm">{t("დახურვა")}</button>
              <button
                type="button"
                onClick={send}
                disabled={pending || !text.trim()}
                className="rounded bg-[#7a1620] px-5 py-2 text-sm font-semibold text-white hover:bg-[#5e1019] disabled:opacity-50"
              >
                {pending ? t("იგზავნება…") : t("გაგზავნა")}
              </button>
            </div>
          </div>
        </div>
      , document.body)}
    </>
  );
}
