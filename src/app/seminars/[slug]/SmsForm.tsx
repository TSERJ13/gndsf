"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { sendSmsCode } from "./sms-actions";
import { useT } from "@/lib/i18n/client";

const field =
  "w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2.5 text-center text-xl tracking-[0.5em] text-white placeholder-white/30 outline-none focus:border-[#c49a5b]";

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
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [hash, setHash] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [left, setLeft] = useState(0);
  const [pending, start] = useTransition();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  function send(p: string) {
    setError("");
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
    if (!/^[0-9]{4,8}$/.test(code) || !hash) return;
    confirmed.current = true;
    setOpen(false);
    setSubmitting(true);
    setTimeout(() => setSubmitting(false), 30_000); // safety: never leave the overlay stuck
    formRef.current?.requestSubmit();
  }

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} className={className}>
      {children}
      <input type="hidden" name="otpHash" value={hash} />
      <input type="hidden" name="code" value={code} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending && !open ? t("იგზავნება SMS…") : buttonLabel}
      </button>

      {submitting && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4" role="status" aria-live="polite">
          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-[#14110d] px-6 py-5 text-white shadow-2xl">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/25 border-t-[#c49a5b]" />
            <span className="text-sm font-medium">{t("რეგისტრაცია მიმდინარეობს…")}</span>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-white/15 bg-[#14110d] p-6 text-white shadow-2xl">
            <h3 className="text-lg font-bold">{t("დაადასტურეთ ნომერი")}</h3>
            {hash ? (
              <>
                <p className="text-sm text-white/70">
                  {t("SMS კოდი გაიგზავნა ნომერზე")}{" "}<span className="font-semibold text-white">{phone}</span>{t(". შეიყვანეთ კოდი რეგისტრაციის დასასრულებლად.")}
                </p>
                <input
                  autoFocus
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      confirm();
                    }
                  }}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="••••"
                  className={field}
                />
              </>
            ) : (
              <p className="text-sm text-rose-300">{error}</p>
            )}
            {hash && error && <p className="text-sm text-rose-300">{error}</p>}
            <div className="flex flex-wrap items-center gap-3">
              {hash && (
                <button
                  type="button"
                  onClick={confirm}
                  disabled={code.length < 4}
                  className="flex-1 rounded-lg bg-[#c49a5b] px-4 py-2.5 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t("დადასტურება")}
                </button>
              )}
              <button
                type="button"
                onClick={() => send(phone)}
                disabled={pending || left > 0}
                className="rounded-lg border border-white/20 px-3 py-2.5 text-xs text-white/80 hover:bg-white/5 disabled:opacity-40"
              >
                {pending ? t("იგზავნება…") : left > 0 ? `${t("ხელახლა")} (${left} ${t("წმ")})` : t("კოდის ხელახლა გაგზავნა")}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="text-xs text-white/50 underline">
                {t("გაუქმება")}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
