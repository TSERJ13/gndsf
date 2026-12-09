"use client";

import { useEffect, useState, useTransition, type InputHTMLAttributes } from "react";
import { useT } from "@/lib/i18n/client";
import { normalizeGePhone } from "@/lib/gosms";
import { checkCode as studioCheck, sendCode as studioSend, type Channel } from "./actions";
import { errorMessages } from "./messages";
import { EMAIL_CODE_LEN, isEmail, SMS_CODE_LEN } from "./validate";

// A phone or e-mail field that is confirmed in place: button → code → green check.
type Send = (channel: Channel, raw: string) => Promise<{ id: string } | { error: string }>;
type Check = (id: string, code: string) => Promise<{ ok: true } | { error: string }>;

export default function VerifiedField({
  channel, label, inputClass, onVerified, fieldName, send: sendAction = studioSend, check: checkAction = studioCheck, ...props
}: {
  channel: Channel; label: string; inputClass: string; onVerified: (id: string) => void;
  /** name/id of the input in the form (defaults to the channel) */
  fieldName?: string;
  /** server actions that send and check the code (defaults to the studio ones) */
  send?: Send; check?: Check;
} & InputHTMLAttributes<HTMLInputElement>) {
  const t = useT();
  const messages = errorMessages(t);
  const length = channel === "email" ? EMAIL_CODE_LEN : SMS_CODE_LEN;
  const [value, setValue] = useState("");
  const [id, setId] = useState("");
  const [code, setCode] = useState("");
  const [ok, setOk] = useState(false);
  const [message, setMessage] = useState("");
  const [wait, setWait] = useState(0);
  const [busy, start] = useTransition();
  const valid = channel === "email" ? isEmail(value.trim()) : !!normalizeGePhone(value);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const run = (task: () => Promise<void>) =>
    start(async () => {
      setMessage("");
      try {
        await task();
      } catch {
        setMessage(messages.failed);
      }
    });

  const send = () =>
    run(async () => {
      const result = await sendAction(channel, value);
      if ("error" in result) return setMessage(messages[result.error as keyof typeof messages] ?? messages.failed);
      setId(result.id);
      setCode("");
      setWait(60);
    });

  const check = (entered: string) =>
    run(async () => {
      const result = await checkAction(id, entered);
      if ("error" in result) return setMessage(messages[result.error as keyof typeof messages] ?? messages.failed);
      setOk(true);
      onVerified(id);
    });

  const reset = () => {
    setOk(false);
    setId("");
    setCode("");
    setMessage("");
    setWait(0);
    onVerified("");
  };

  return (
    <div className="col-span-2">
      <label className="text-[13px] font-medium text-gray-600" htmlFor={fieldName ?? channel}>{label}</label>
      <div className="flex items-stretch gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            {...props}
            id={fieldName ?? channel}
            name={fieldName ?? channel}
            required
            value={value}
            readOnly={ok}
            onChange={(e) => {
              setValue(e.target.value);
              if (id) reset(); // a code belongs to the value it was sent to
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || ok) return;
              e.preventDefault();
              if (valid && !id && !busy) send();
            }}
            className={`${inputClass} ${ok ? "!border-green-500 bg-green-50 pr-9" : ""}`}
          />
          {ok && (
            <span role="img" aria-label={t("დადასტურებულია")} className="absolute right-2 top-1/2 mt-0.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-green-600 text-[12px] font-bold text-white">✓</span>
          )}
        </div>
        {ok ? (
          <button type="button" onClick={reset} className="mt-1 shrink-0 text-[12px] text-gray-500 underline">{t("შეცვლა")}</button>
        ) : (
          !id && (
            <button type="button" disabled={!valid || busy} onClick={send} className="mt-1 shrink-0 rounded-md border border-[#8B1E0F] px-4 text-[13px] font-bold text-[#8B1E0F] disabled:border-gray-200 disabled:text-gray-400">
              {busy ? "…" : t("დამოწმება")}
            </button>
          )
        )}
      </div>
      {id && !ok && (
        <div className="mt-2 flex items-center gap-3">
          <input
            aria-label={`${label}: ${t("კოდი")}`}
            value={code}
            autoFocus
            readOnly={busy}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder={t("კოდი")}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            onChange={(e) => {
              // checked as soon as the last digit is typed
              const next = e.target.value.replace(/\D/g, "").slice(0, length);
              setCode(next);
              if (next.length === length && next !== code && !busy) check(next);
            }}
            className="w-32 rounded-md border border-gray-300 py-1.5 text-center text-[16px] font-bold tracking-[0.2em] outline-none focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15"
          />
          <button type="button" disabled={busy || wait > 0} onClick={send} className="text-[12px] text-[#8B1E0F] underline disabled:text-gray-400 disabled:no-underline">
            {t("თავიდან გაგზავნა")}{wait > 0 ? ` (${wait})` : ""}
          </button>
        </div>
      )}
      <p role="alert" className="text-[12px] font-bold text-red-700 empty:hidden">{message}</p>
      {id && !ok && !message && (
        <p className="mt-1 text-[11px] text-gray-400">{channel === "email" ? t("კოდი გაიგზავნა მეილზე. ნახეთ „სპამიც“.") : t("კოდი გაიგზავნა SMS-ით.")}</p>
      )}
    </div>
  );
}
