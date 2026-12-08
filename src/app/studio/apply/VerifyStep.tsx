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

  if (ok) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-green-300 bg-green-50 p-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-600 font-bold text-white">✓</span>
        <span className="min-w-0">
          <span className="block text-[14px] font-bold text-green-800">{title} — {t("დადასტურებულია")}</span>
          <span className="block truncate text-[13px] text-gray-600">{target}</span>
        </span>
      </div>
    );
  }
  return (
    <form
      method="post"
      className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && code.length === length) check(code);
      }}
    >
      <p className="text-[15px] font-bold text-gray-900">{title}</p>
      <p className="mt-0.5 break-words text-[13px] text-gray-500">{t("კოდი გამოგზავნილია:")} {target}</p>
      <div className="mt-3 flex gap-2">
        <input
          aria-label={title}
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder={"•".repeat(length)}
          onChange={(e) => {
            const value = e.target.value.replace(/\D/g, "").slice(0, length);
            setCode(value);
            if (value.length === length && value !== code && !busy) check(value);
          }}
          className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-3 text-center text-[22px] font-bold tracking-[0.4em] outline-none focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15"
        />
        <button disabled={busy || code.length !== length} className="btn-red rounded-lg px-4 text-[14px] font-bold text-white disabled:opacity-50">
          {busy ? "…" : t("დადასტურება")}
        </button>
      </div>
      {message && <p role="alert" className="mt-2 text-[13px] font-bold text-red-700">{message}</p>}
      <button
        type="button"
        disabled={busy || wait > 0}
        onClick={() => {
          setCode("");
          setWait(60);
          run(() => resendCode(signup.id, channel));
        }}
        className="mt-3 text-[13px] font-medium text-[#8B1E0F] underline disabled:text-gray-400 disabled:no-underline"
      >
        {t("კოდის ხელახლა გაგზავნა")}{wait > 0 ? ` (${wait})` : ""}
      </button>
    </form>
  );
}

export default function VerifyStep({ signup, onStep, onBack }: { signup: Pending; onStep: (s: Step) => void; onBack: () => void }) {
  const t = useT();
  return (
    <div className="space-y-4">
      {signup.logoUrl && (
        <div className="flex items-center gap-3 text-[13px] font-bold text-green-700">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={signup.logoUrl} alt="" className="h-12 w-12 rounded-lg border border-gray-200 bg-white object-contain" />
          ✓ {t("ლოგო აიტვირთა")}
        </div>
      )}
      <CodeCard channel="email" signup={signup} onStep={onStep} title={t("ელფოსტა")} target={signup.email} length={EMAIL_CODE_LEN} />
      <CodeCard channel="phone" signup={signup} onStep={onStep} title={t("ტელეფონი")} target={`+${signup.phone}`} length={SMS_CODE_LEN} />
      <p className="text-[13px] text-gray-500">{t("წერილი თუ არ ჩანს, ნახეთ „სპამის“ საქაღალდე.")}</p>
      <button type="button" onClick={onBack} className="text-[13px] font-medium text-gray-600 underline">
        {t("ელფოსტა ან ნომერი არასწორია? შეცვლა")}
      </button>
    </div>
  );
}
