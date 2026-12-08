"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { sendSmsCode } from "./sms-actions";
import { useT } from "@/lib/i18n/client";

const OTP_LEN = 4; // must match the OTP length configured for the GoSMS API key

// Wraps a registration form. Pressing the submit button first sends an SMS
// code to the entered phone; once the person types the code the form is
// really submitted (phone + otpHash + code go to the server action, which
// verifies them with GoSMS).
export default function SmsForm({
  action,
  className,
  buttonLabel,
  buttonClass,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  className?: string;
  buttonLabel: string;
  buttonClass: string;
  children: ReactNode;
}) {
  const t = useT();
  const formRef = useRef<HTMLFormElement>(null);
  const confirmed = useRef(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [hash, setHash] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [left, setLeft] = useState(0);
  const [pending, start] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<() => void>(() => {});

  // Freeze the page behind the dialog (no jumping when the mobile keyboard opens).
  useEffect(() => {
    if (!open && !submitting) return;
    const el = document.documentElement, prev = el.style.overflow;
    el.style.overflow = "hidden";
    return () => { el.style.overflow = prev; };
  }, [open, submitting]);

  // Focus the code field without scrolling the page.
  useEffect(() => {
    if (open && hash) inputRef.current?.focus({ preventScroll: true });
  }, [open, hash]);

  // Submit automatically once the last digit is in.
  useEffect(() => {
    if (!open || !hash || code.length !== OTP_LEN) return;
    const id = setTimeout(() => confirmRef.current(), 250);
    return () => clearTimeout(id);
  }, [code, open, hash]);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  function send(p: string) {
    setError("");
    setCode("");
    start(async () => {
      const r = await sendSmsCode(p);
      if (r.ok) {
        setHash(r.hash);
        setLeft(60);
        setOpen(true);
      } else {
        setError(r.error);
        setOpen(true);
      }
    });
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (confirmed.current) return; // verified → let the server action run
    e.preventDefault();
    const p = String(new FormData(e.currentTarget).get("phone") ?? "");
    setPhone(p);
    setCode("");
    setHash("");
    send(p);
  }

  function confirm() {
    if (code.length !== OTP_LEN || !hash || confirmed.current) return;
    confirmed.current = true;
    setOpen(false);
    setSubmitting(true);
    setTimeout(() => setSubmitting(false), 30_000); // safety: never leave the overlay stuck
    formRef.current?.requestSubmit();
  }

  confirmRef.current = confirm;

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} className={className}>
      {children}
      <input type="hidden" name="otpHash" value={hash} />
      <input type="hidden" name="code" value={code} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending && !open ? t("იგზავნება SMS…") : buttonLabel}
      </button>

      {mounted && submitting && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4" role="status" aria-live="polite">
          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-[#14110d] px-6 py-5 text-white shadow-2xl">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/25 border-t-[#c49a5b]" />
            <span className="text-sm font-medium">{t("რეგისტრაცია მიმდინარეობს…")}</span>
          </div>
        </div>,
        document.body,
      )}

      {mounted && open && createPortal(
        <div className="fixed inset-0 z-[210] flex items-start justify-center overflow-y-auto bg-black/70 px-4 pb-4 pt-[max(4rem,env(safe-area-inset-top))] sm:items-center sm:pt-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm space-y-5 rounded-2xl border border-white/15 bg-[#14110d] p-5 text-white shadow-2xl sm:p-6">
            <h3 className="text-lg font-bold">{t("დაადასტურეთ ნომერი")}</h3>
            {hash ? (
              <>
                <p className="text-sm leading-relaxed text-white/70">
                  {t("SMS კოდი გაიგზავნა ნომერზე")}{" "}<span className="whitespace-nowrap font-semibold text-white">{phone}</span>{t(". შეიყვანეთ კოდი რეგისტრაციის დასასრულებლად.")}
                </p>
                <div className="relative mx-auto w-fit">
                  <div className="flex justify-center gap-2.5 sm:gap-3" aria-hidden>
                    {Array.from({ length: OTP_LEN }, (_, i) => {
                      const active = focused && i === Math.min(code.length, OTP_LEN - 1);
                      return (
                        <div key={i} className={`flex h-14 w-12 items-center justify-center rounded-xl border text-2xl font-semibold tabular-nums transition sm:h-16 sm:w-14 ${active ? "border-[#c49a5b] bg-white/10 ring-2 ring-[#c49a5b]/40" : code[i] ? "border-white/30 bg-white/10" : "border-white/15 bg-black/40"}`}>
                          {code[i] ?? (active && code.length < OTP_LEN ? <span className="h-6 w-px animate-pulse bg-[#c49a5b]" /> : "")}
                        </div>
                      );
                    })}
                  </div>
                  {/* One real input over the boxes: keeps paste, SMS autofill suggestion and backspace native */}
                  <input
                    ref={inputRef}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, OTP_LEN))}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        confirm();
                      }
                    }}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="one-time-code"
                    maxLength={OTP_LEN}
                    aria-label="SMS code"
                    className="absolute inset-0 h-full w-full cursor-text bg-transparent text-[16px] opacity-0"
                  />
                </div>
              </>
            ) : (
              <p className="text-sm text-rose-300">{error}</p>
            )}
            {hash && error && <p className="text-center text-sm text-rose-300">{error}</p>}
            <div className="space-y-3">
              {hash && (
                <button
                  type="button"
                  onClick={confirm}
                  disabled={code.length !== OTP_LEN}
                  className="h-12 w-full rounded-xl bg-[#c49a5b] px-4 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t("დადასტურება")}
                </button>
              )}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => send(phone)}
                  disabled={pending || left > 0}
                  className="h-10 rounded-lg border border-white/20 px-3 text-xs text-white/80 hover:bg-white/5 disabled:opacity-40"
                >
                  {pending ? t("იგზავნება…") : left > 0 ? `${t("ხელახლა")} (${left} ${t("წმ")})` : t("კოდის ხელახლა გაგზავნა")}
                </button>
                <button type="button" onClick={() => setOpen(false)} className="h-10 px-2 text-xs text-white/50 underline">
                  {t("გაუქმება")}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </form>
  );
}
