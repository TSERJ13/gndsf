"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import LogoField from "./LogoField";
import VerifiedField from "./VerifiedField";
import PasswordInput from "@/components/PasswordInput";
import { useT } from "@/lib/i18n/client";
import { submitApplication } from "./actions";
import { errorMessages } from "./messages";
import type { ApplyError } from "./validate";

// 16px on phones keeps iPhone from zooming into the field.
const input =
  "mt-1 w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-[16px] text-gray-900 outline-none transition-colors focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15 md:text-[15px]";
const label = "text-[13px] font-medium text-gray-600";

function Section({ n, title, className = "", children }: { n: number; title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`${className} rounded-2xl border border-gray-200 bg-white p-4 shadow-sm md:p-6`}>
      <h2 className="mb-4 flex items-center gap-2.5 text-[16px] font-bold text-gray-900">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#8B1520] text-[13px] text-white">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}
export default function ApplyForm() {
  const t = useT();
  const [error, setError] = useState<ApplyError | null>(null);
  const [emailId, setEmailId] = useState("");
  const [phoneId, setPhoneId] = useState("");
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const [ready, setReady] = useState(false);
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    alert.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  useEffect(() => {
    if (emailId && phoneId) setError((e) => (e === "verify" ? null : e));
  }, [emailId, phoneId]);

  const messages = errorMessages(t);
  const eye = { showLabel: t("პაროლის ჩვენება"), hideLabel: t("პაროლის დამალვა") };

  if (done) {
    return (
      <div className="mt-5 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-green-600 text-[20px] font-bold text-white">✓</div>
        <h2 className="mt-3 text-[17px] font-bold text-gray-900">{t("განაცხადი მიღებულია")}</h2>
        <p className="mt-1 text-[13px] text-gray-600">{t("დამტკიცებისას ელფოსტაზე მოგივათ შეტყობინება.")}</p>
        <Link href="/" className="mt-4 inline-block text-[13px] font-medium text-[#8B1E0F] hover:underline">{t("მთავარ გვერდზე")}</Link>
      </div>
    );
  }

  return (
    <form
      method="post"
      className="mt-5 grid gap-4 md:grid-cols-2 md:gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        data.set("emailId", emailId);
        data.set("phoneId", phoneId);
        setError(null);
        if (!emailId || !phoneId) return setError("verify");
        start(async () => {
          try {
            const result = await submitApplication(data);
            if ("error" in result) return setError(result.error);
            setDone(true);
            window.scrollTo({ top: 0 });
          } catch {
            setError("failed");
          }
        });
      }}
    >
      <Section n={1} title={t("სტუდია")}>
        {/* logo beside the studio's name; above it on phones */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <LogoField />
          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <label className={label} htmlFor="name">{t("სტუდიის სახელი")}</label>
              <input id="name" name="name" required maxLength={120} autoComplete="organization" className={input} />
            </div>
            <div>
              <label className={label} htmlFor="city">{t("ქალაქი")}</label>
              <input id="city" name="city" required maxLength={80} autoComplete="address-level2" className={input} />
            </div>
          </div>
        </div>
      </Section>

      <Section n={2} title={t("საკონტაქტო")}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className={label} htmlFor="contactName">{t("ხელმძღვანელი")}</label>
            <input id="contactName" name="contactName" required maxLength={120} autoComplete="name" placeholder={t("სახელი, გვარი")} className={input} />
          </div>
          <VerifiedField channel="phone" label={t("ტელეფონი")} inputClass={input} onVerified={setPhoneId} type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="5XX XX XX XX" />
          <VerifiedField channel="email" label={t("ელფოსტა")} inputClass={input} onVerified={setEmailId} type="email" autoComplete="email" autoCapitalize="none" maxLength={160} />
        </div>
      </Section>

      <Section n={3} title={t("პაროლი")} className="md:col-span-2">
        <div className="grid gap-4 sm:grid-cols-2 md:gap-5">
          <div>
            <label className={label} htmlFor="password">{t("პაროლი")}</label>
            <PasswordInput {...eye} id="password" name="password" minLength={8} required autoComplete="new-password" placeholder={t("მინ. 8 სიმბოლო")} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="passwordConfirm">{t("გაიმეორეთ")}</label>
            <PasswordInput {...eye} id="passwordConfirm" name="passwordConfirm" minLength={8} required autoComplete="new-password" className={input} />
          </div>
        </div>
      </Section>

      <div className="flex flex-col gap-3 md:col-span-2 md:mx-auto md:w-full md:max-w-md">
      {/* bots only */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {error && (
        <div ref={alert} role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[14px] text-red-800">
          {messages[error]}
          {error === "exists" && (
            <span className="mt-1 flex gap-4 font-bold">
              <Link href="/login" className="underline">{t("შესვლა")}</Link>
              <Link href="/forgot-password" className="underline">{t("პაროლის აღდგენა")}</Link>
            </span>
          )}
        </div>
      )}

      <button disabled={!ready || pending} className="btn-red w-full rounded-lg py-3.5 text-[16px] font-bold text-white transition-opacity disabled:opacity-60">
        {pending ? t("იგზავნება…") : t("რეგისტრაცია")}
      </button>
      <p className="text-center text-[12px] text-gray-400">
        <Link href="/privacy" className="underline">{t("კონფიდენციალურობის პოლიტიკა")}</Link>
      </p>
      </div>
    </form>
  );
}
