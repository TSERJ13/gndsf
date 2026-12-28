"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import LogoField from "./LogoField";
import VerifiedField from "./VerifiedField";
import PasswordInput from "@/components/PasswordInput";
import { useT } from "@/lib/i18n/client";
import { submitApplication } from "./actions";
import { errorMessages } from "./messages";
import { toLatin, type ApplyError } from "./validate";

// 16px on phones keeps iPhone from zooming into the field.
const input =
  "mt-1 w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-[16px] text-gray-900 outline-none transition-colors focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15 md:text-[15px]";
const label = "text-[13px] font-medium text-gray-600";

function Section({ title, hint, hidden, children }: { title: string; hint?: string; hidden: boolean; children: React.ReactNode }) {
  return (
    <section hidden={hidden} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm md:p-8">
      <h2 className="text-[20px] font-bold text-gray-900">{title}</h2>
      {hint && <p className="mt-1 text-[13px] text-gray-500">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Progress({ at, names }: { at: number; names: string[] }) {
  return (
    <ol className="flex items-center">
      {names.map((name, i) => (
        <li key={name} className={`flex items-center ${i < names.length - 1 ? "flex-1" : ""}`}>
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold ${i < at ? "bg-green-600 text-white" : i === at ? "bg-[#8B1520] text-white" : "bg-gray-200 text-gray-500"}`}>{i < at ? "✓" : i + 1}</span>
          <span className={`ml-2 hidden text-[13px] font-bold sm:inline ${i === at ? "text-gray-900" : "text-gray-400"}`}>{name}</span>
          {i < names.length - 1 && <span className={`mx-3 h-0.5 flex-1 ${i < at ? "bg-green-600" : "bg-gray-200"}`} />}
        </li>
      ))}
    </ol>
  );
}

export default function ApplyForm() {
  const t = useT();
  const [error, setError] = useState<ApplyError | null>(null);
  const [emailId, setEmailId] = useState("");
  const [phoneId, setPhoneId] = useState("");
  const [done, setDone] = useState(false);
  const [step, setStep] = useState(0);
  const formEl = useRef<HTMLFormElement>(null);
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

  const go = (to: number) => {
    setError(null);
    setStep(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const filled = (...names: string[]) => names.every((n) => (formEl.current?.elements.namedItem(n) as HTMLInputElement | null)?.value.trim());
  const next = () => {
    if (step === 0 && !filled("name", "city")) return setError("fields");
    if (step === 1 && !filled("contactName")) return setError("fields");
    if (step === 1 && (!phoneId || !emailId)) return setError("verify");
    go(step + 1);
  };
  const names = [t("სტუდია"), t("საკონტაქტო"), t("პაროლი")];

  return (
    <div className="mx-auto mt-6 max-w-xl">
    <Progress at={step} names={names} />
    <form
      ref={formEl}
      method="post"
      className="mt-6 space-y-5"
      onChange={() => setError((e) => (e === "fields" ? null : e))}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        if (step < 2) return next(); // Enter key moves on instead of sending
        const data = new FormData(e.currentTarget);
        data.set("emailId", emailId);
        data.set("phoneId", phoneId);
        setError(null);
        if (!emailId || !phoneId) return go(1), setError("verify");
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
      <Section hidden={step !== 0} title={t("სტუდია")} hint={t("ლოგო არასავალდებულოა")}>
        <div className="space-y-5">
          <LogoField />
          <div>
            <label className={label} htmlFor="name">{t("სტუდიის სახელი")}</label>
            <input id="name" name="name" required maxLength={120} autoComplete="organization" className={input} />
          </div>
          <div>
            <label className={label} htmlFor="nameEn">{t("სახელი ინგლისურად")} <span className="text-gray-400">({t("არასავალდებულო")})</span></label>
            <input id="nameEn" name="nameEn" maxLength={120} lang="en" autoCapitalize="words" placeholder="Studio name in English" onChange={(e) => { e.target.value = toLatin(e.target.value); }} className={input} />
            <p className="mt-1 text-[12px] text-gray-400">{t("ლათინური ასოებით")}</p>
          </div>
          <div>
            <label className={label} htmlFor="city">{t("ქალაქი")}</label>
            <input id="city" name="city" required maxLength={80} autoComplete="address-level2" className={input} />
          </div>
        </div>
      </Section>

      <Section hidden={step !== 1} title={t("საკონტაქტო")} hint={t("ტელეფონსა და ელფოსტას კოდით დავამოწმებთ")}>
        <div className="space-y-5">
          <div>
            <label className={label} htmlFor="contactName">{t("ხელმძღვანელი")}</label>
            <input id="contactName" name="contactName" required maxLength={120} autoComplete="name" placeholder={t("სახელი, გვარი")} className={input} />
          </div>
          <VerifiedField channel="phone" label={t("ტელეფონი")} inputClass={input} onVerified={setPhoneId} type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="5XX XX XX XX" />
          <VerifiedField channel="email" label={t("ელფოსტა")} inputClass={input} onVerified={setEmailId} type="email" autoComplete="email" autoCapitalize="none" maxLength={160} />
        </div>
      </Section>

      <Section hidden={step !== 2} title={t("პაროლი")} hint={t("ამით შეხვალთ სტუდიის გვერდზე")}>
        <div className="space-y-5">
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

      <div className="flex gap-3">
        {step > 0 && (
          <button type="button" onClick={() => go(step - 1)} className="rounded-lg border border-gray-300 px-6 py-3.5 text-[15px] font-bold text-gray-700 hover:bg-gray-50">
            {t("უკან")}
          </button>
        )}
        {step < 2 ? (
          <button type="button" onClick={next} className="btn-red flex-1 rounded-lg py-3.5 text-[16px] font-bold text-white">{t("შემდეგი")}</button>
        ) : (
          <button disabled={!ready || pending} className="btn-red flex-1 rounded-lg py-3.5 text-[16px] font-bold text-white transition-opacity disabled:opacity-60">
            {pending ? t("იგზავნება…") : t("რეგისტრაცია")}
          </button>
        )}
      </div>
      <p className="text-center text-[12px] text-gray-400">
        <Link href="/privacy" className="underline">{t("კონფიდენციალურობის პოლიტიკა")}</Link>
      </p>
    </form>
    </div>
  );
}
