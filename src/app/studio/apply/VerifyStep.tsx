"use client";

import { useEffect, useState, useTransition } from "react";
import { useT } from "@/lib/i18n/client";
import { confirmCode, resendCode, type Channel, type Step } from "./actions";
import { EMAIL_CODE_LEN, SMS_CODE_LEN, type ApplyError } from "./validate";

export type Pending = Extract<Step, { id: string }>;

function CodeCard({
  channel, signup, onStep, title, target, length,
}: {
  channel: Channel; signup: Pending; onStep: (s: Step) => void; title: string; target: string; length: number;
}) {
  const t = useT();
  const ok = channel === "email" ? signup.emailOk : signup.phoneOk;
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [wait, setWait] = useState(60);
  const [busy, start] = useTransition();

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const messages: Partial<Record<ApplyError, string>> = {
    code: t("კოდი არასწორია."),
    tries: t("ძალიან ბევრი მცდელობა. გამოითხოვეთ ახალი კოდი."),
    send: t("კოდი ვერ გაიგზავნა. სცადეთ ხელახლა."),
    wait: t("ცოტა ხანში სცადეთ."),
    limit: t("ახალი კოდის ლიმიტი ამოიწურა."),
    exists: t("ამ ელფოსტით ანგარიში უკვე არსებობს."),
    pending: t("ამ ელფოსტით განაცხადი უკვე განხილვაშია."),
    failed: t("ვერ გაიგზავნა. სცადეთ თავიდან."),
  };

  const run = (action: () => Promise<Step>) =>
    start(async () => {
      setMessage("");
      try {
        const next = await action();
        if (next.error && next.error !== "expired") setMessage(messages[next.error] ?? "");
        onStep(next);
      } catch {
        setMessage(t("ვერ გაიგზავნა. სცადეთ თავიდან."));
      }
    });
  const check = (value: string) => run(() => confirmCode(signup.id, channel, value));

  return (
    <form
      method="post"
      className="py-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && code.length === length) check(code);
      }}
    >
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold text-gray-900">{title}</span>
          <span className="block truncate text-[12px] text-gray-500">{target}</span>
        </span>
        {ok ? (
          <span className="text-[13px] font-bold text-green-700">✓ {t("დადასტურებულია")}</span>
        ) : (
          <input
            aria-label={title}
            value={code}
            disabled={busy}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder={"•".repeat(length)}
            onChange={(e) => {
              // checked as soon as the last digit is typed
              const value = e.target.value.replace(/\D/g, "").slice(0, length);
              setCode(value);
              if (value.length === length && value !== code) check(value);
            }}
            className="w-32 rounded-md border border-gray-300 py-2 text-center text-[17px] font-bold tracking-[0.25em] outline-none focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15 disabled:opacity-50"
          />
        )}
      </div>
      {!ok && (
        <div className="mt-1 flex items-start justify-between gap-3 text-[12px]">
          <span role="alert" className="font-bold text-red-700">{message}</span>
          <button
            type="button"
            disabled={busy || wait > 0}
            onClick={() => {
              setCode("");
              setWait(60);
              run(() => resendCode(signup.id, channel));
            }}
            className="shrink-0 text-[#8B1E0F] underline disabled:text-gray-400 disabled:no-underline"
          >
            {t("თავიდან გაგზავნა")}{wait > 0 ? ` (${wait})` : ""}
          </button>
        </div>
      )}
    </form>
  );
}

export default function VerifyStep({ signup, onStep, onBack }: { signup: Pending; onStep: (s: Step) => void; onBack: () => void }) {
  const t = useT();
  return (
    <div className="mt-5">
      <p className="text-center text-[13px] text-gray-600">{t("შეიყვანეთ მიღებული კოდები")}</p>
      {signup.logoUrl && (
        <p className="mt-2 flex items-center justify-center gap-2 text-[12px] font-bold text-green-700">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={signup.logoUrl} alt="" className="h-7 w-7 rounded border border-gray-200 object-contain" />
          ✓ {t("ლოგო აიტვირთა")}
        </p>
      )}
      <div className="mt-2 divide-y divide-gray-100 border-y border-gray-100">
        <CodeCard channel="email" signup={signup} onStep={onStep} title={t("ელფოსტა")} target={signup.email} length={EMAIL_CODE_LEN} />
        <CodeCard channel="phone" signup={signup} onStep={onStep} title={t("ტელეფონი")} target={`+${signup.phone}`} length={SMS_CODE_LEN} />
      </div>
      <p className="mt-3 flex items-center justify-between gap-3 text-[12px] text-gray-400">
        <span>{t("ნახეთ „სპამიც“")}</span>
        <button type="button" onClick={onBack} className="text-gray-600 underline">{t("მონაცემების შეცვლა")}</button>
      </p>
    </div>
  );
}
