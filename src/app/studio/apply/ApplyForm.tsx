"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import PhotoInput from "@/components/PhotoInput";
import PasswordInput from "@/components/PasswordInput";
import { useT } from "@/lib/i18n/client";
import { submitClubRegistration } from "./actions";
import type { ApplyError } from "./validate";

// 16px text keeps iPhone from zooming into the field.
const input =
  "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3.5 py-3 text-[16px] text-gray-900 outline-none transition-colors focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15";
const label = "text-[14px] font-medium text-gray-700";
const section = "text-[12px] font-bold uppercase tracking-wider text-gray-400";

export default function ApplyForm() {
  const t = useT();
  const [error, setError] = useState<ApplyError | null>(null);
  const [fileName, setFileName] = useState("");
  const [pending, start] = useTransition();
  const [ready, setReady] = useState(false);
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    alert.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  const messages: Record<ApplyError, string> = {
    fields: t("შეავსეთ სავალდებულო ველები."),
    email: t("ელფოსტა არასწორია."),
    phone: t("ტელეფონის ნომერი არასწორია."),
    shortpass: t("პაროლი მინიმუმ 8 სიმბოლო უნდა იყოს."),
    mismatch: t("პაროლები არ ემთხვევა."),
    exists: t("ამ ელფოსტით ანგარიში უკვე არსებობს."),
    pending: t("ამ ელფოსტით განაცხადი უკვე განხილვაშია."),
    failed: t("ვერ გაიგზავნა. სცადეთ თავიდან."),
  };
  const req = <span className="text-[#B83A14]"> *</span>;
  const eye = { showLabel: t("პაროლის ჩვენება"), hideLabel: t("პაროლის დამალვა") };

  return (
    <form
      method="post"
      className="mt-6 space-y-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm md:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const result = await submitClubRegistration(data);
          if (result?.error) setError(result.error);
        });
      }}
    >
      <p className={section}>{t("სტუდია")}</p>
      <div>
        <label className={label} htmlFor="name">{t("სტუდიის სახელი")}{req}</label>
        <input id="name" name="name" required maxLength={120} autoComplete="organization" className={input} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="city">{t("ქალაქი")}{req}</label>
          <input id="city" name="city" required maxLength={80} autoComplete="address-level2" className={input} />
        </div>
        <div>
          <label className={label} htmlFor="phone">{t("ტელეფონი")}{req}</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" required maxLength={40} autoComplete="tel" placeholder="5XX XX XX XX" className={input} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="contactName">{t("ხელმძღვანელი (სახელი, გვარი)")}{req}</label>
        <input id="contactName" name="contactName" required maxLength={120} autoComplete="name" className={input} />
      </div>
      <div>
        <span className={label}>{t("ლოგო")}</span>
        <div className="mt-1.5 flex flex-wrap items-center gap-3" onChange={(e) => setFileName((e.target as HTMLInputElement).files?.[0]?.name ?? "")}>
          <label htmlFor="logo" className="cursor-pointer rounded-lg border border-gray-300 px-4 py-2.5 text-[14px] font-bold text-gray-700 hover:bg-gray-50 focus-within:ring-2">
            {t("სურათის არჩევა")}
          </label>
          <span className="max-w-[180px] truncate text-[13px] text-gray-500">{fileName || t("არასავალდებულო")}</span>
          <PhotoInput id="logo" name="logo" logo className="sr-only" />
        </div>
      </div>

      <div className="space-y-5 border-t border-gray-100 pt-5">
        <p className={section}>{t("შესვლის მონაცემები")}</p>
        <div>
          <label className={label} htmlFor="email">{t("ელფოსტა")}{req}</label>
          <input id="email" name="email" type="email" required maxLength={160} autoComplete="email" autoCapitalize="none" className={input} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="password">{t("პაროლი")}{req}</label>
            <PasswordInput {...eye} id="password" name="password" minLength={8} required autoComplete="new-password" placeholder={t("მინ. 8 სიმბოლო")} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="passwordConfirm">{t("გაიმეორეთ")}{req}</label>
            <PasswordInput {...eye} id="passwordConfirm" name="passwordConfirm" minLength={8} required autoComplete="new-password" className={input} />
          </div>
        </div>
      </div>

      {/* bots only */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {error && (
        <div ref={alert} role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-red-800">
          {messages[error]}
          {error === "exists" && (
            <span className="mt-1 flex gap-4 font-bold">
              <Link href="/login" className="underline">{t("შესვლა")}</Link>
              <Link href="/forgot-password" className="underline">{t("პაროლის აღდგენა")}</Link>
            </span>
          )}
        </div>
      )}

      <button disabled={!ready || pending} className="btn-red w-full rounded-lg px-4 py-3.5 text-[15px] font-bold text-white transition-opacity disabled:opacity-60">
        {pending ? t("იგზავნება…") : t("გაგზავნა")}
      </button>
      <p className="text-center text-[12px] text-gray-500">
        <Link href="/privacy" className="underline">{t("კონფიდენციალურობის პოლიტიკა")}</Link>
      </p>
    </form>
  );
}
