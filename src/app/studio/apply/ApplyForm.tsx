"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import LogoField from "./LogoField";
import VerifyStep, { type Pending } from "./VerifyStep";
import PasswordInput from "@/components/PasswordInput";
import { useT } from "@/lib/i18n/client";
import { signupStatus, startSignup, type Step } from "./actions";
import type { ApplyError } from "./validate";

// 16px text keeps iPhone from zooming into the field.
const input =
  "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3.5 py-3 text-[16px] text-gray-900 outline-none transition-colors focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15";
const label = "text-[14px] font-medium text-gray-700";
const section = "text-[12px] font-bold uppercase tracking-wider text-gray-400";
const KEY = "studio-signup"; // lets the codes screen survive a reload (e.g. after opening the mail app)

const store = {
  get: () => { try { return sessionStorage.getItem(KEY); } catch { return null; } },
  set: (id: string | null) => { try { if (id) sessionStorage.setItem(KEY, id); else sessionStorage.removeItem(KEY); } catch {} },
};

function Steps({ at }: { at: number }) {
  const t = useT();
  return (
    <ol className="mt-6 flex items-center gap-2 text-[12px] font-bold">
      {[t("მონაცემები"), t("დადასტურება"), t("განხილვა")].map((name, i) => (
        <li key={name} className={`flex-1 border-t-4 pt-2 ${i <= at ? "border-[#8B1520] text-gray-900" : "border-gray-200 text-gray-400"}`}>
          {i + 1}. {name}
        </li>
      ))}
    </ol>
  );
}

export default function ApplyForm() {
  const t = useT();
  const [error, setError] = useState<ApplyError | null>(null);
  const [signup, setSignup] = useState<Pending | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const [ready, setReady] = useState(false);
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setReady(true);
    const id = store.get();
    if (id) signupStatus(id).then((s) => ("id" in s ? (setSignup(s), setVerifying(true)) : store.set(null))).catch(() => {});
  }, []);

  const onStep = (s: Step) => {
    if (!("id" in s)) {
      // expired: back to the form
      store.set(null);
      setVerifying(false);
      return setError(s.error);
    }
    setSignup(s);
    if (s.done) {
      store.set(null);
      setDone(true);
      window.scrollTo({ top: 0 });
    }
  };
  useEffect(() => {
    alert.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  const messages: Record<ApplyError, string> = {
    fields: t("შეავსეთ სავალდებულო ველები."),
    email: t("ელფოსტა არასწორია."),
    phone: t("ტელეფონის ნომერი არასწორია."),
    shortpass: t("პაროლი მინიმუმ 8 სიმბოლო უნდა იყოს."),
    mismatch: t("პაროლები არ ემთხვევა."),
    logo: t("ლოგო ვერ აიტვირთა. აირჩიეთ სხვა სურათი (მაქს. 1 მბ) ან გააგრძელეთ ლოგოს გარეშე."),
    limit: t("ძალიან ბევრი მცდელობა. სცადეთ ერთ საათში."),
    send: t("კოდი ვერ გაიგზავნა. სცადეთ ხელახლა."),
    code: t("კოდი არასწორია."),
    tries: t("ძალიან ბევრი მცდელობა. გამოითხოვეთ ახალი კოდი."),
    wait: t("ცოტა ხანში სცადეთ."),
    expired: t("კოდის ვადა გავიდა. შეავსეთ ფორმა თავიდან."),
    exists: t("ამ ელფოსტით ანგარიში უკვე არსებობს."),
    pending: t("ამ ელფოსტით განაცხადი უკვე განხილვაშია."),
    failed: t("ვერ გაიგზავნა. სცადეთ თავიდან."),
  };
  const req = <span className="text-[#B83A14]"> *</span>;
  const eye = { showLabel: t("პაროლის ჩვენება"), hideLabel: t("პაროლის დამალვა") };

  if (done) {
    return (
      <>
        <Steps at={2} />
        <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-600 text-[26px] font-bold text-white">✓</div>
          <h2 className="mt-5 text-[22px] font-bold text-gray-900">{t("განაცხადი მიღებულია")}</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-gray-600">{t("დამტკიცებისას ელფოსტაზე მოგივათ შეტყობინება.")}</p>
          <Link href="/" className="mt-6 inline-block text-[14px] font-medium text-[#8B1E0F] hover:underline">{t("მთავარ გვერდზე")}</Link>
        </div>
      </>
    );
  }

  return (
    <>
    <Steps at={verifying ? 1 : 0} />
    {verifying && signup && (
      <div className="mt-6">
        <VerifyStep signup={signup} onStep={onStep} onBack={() => { store.set(null); setVerifying(false); }} />
      </div>
    )}
    {/* stays mounted while confirming, so nothing typed is lost on "change" */}
    <form
      hidden={verifying}
      method="post"
      className="mt-6 space-y-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm md:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          try {
            const result = await startSignup(data);
            if (!("id" in result)) return setError(result.error);
            store.set(result.id);
            setSignup(result);
            setVerifying(true);
            window.scrollTo({ top: 0 });
          } catch {
            setError("failed");
          }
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
      <LogoField />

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
        {pending ? t("იგზავნება…") : t("გაგრძელება")}
      </button>
      <p className="text-center text-[12px] text-gray-500">
        <Link href="/privacy" className="underline">{t("კონფიდენციალურობის პოლიტიკა")}</Link>
      </p>
    </form>
    </>
  );
}
