"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import LogoField from "./LogoField";
import VerifyStep, { type Pending } from "./VerifyStep";
import PasswordInput from "@/components/PasswordInput";
import { useT } from "@/lib/i18n/client";
import { signupStatus, startSignup, type Step } from "./actions";
import type { ApplyError } from "./validate";

// 16px on phones keeps iPhone from zooming into the field.
const input =
  "mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-[16px] text-gray-900 outline-none transition-colors focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15 md:text-[14px]";
const label = "text-[12px] font-medium text-gray-600";
const KEY = "studio-signup"; // lets the codes screen survive a reload (e.g. after opening the mail app)

const store = {
  get: () => { try { return sessionStorage.getItem(KEY); } catch { return null; } },
  set: (id: string | null) => { try { if (id) sessionStorage.setItem(KEY, id); else sessionStorage.removeItem(KEY); } catch {} },
};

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
    <>
    {verifying && signup && (
      <VerifyStep signup={signup} onStep={onStep} onBack={() => { store.set(null); setVerifying(false); }} />
    )}
    {/* stays mounted while confirming, so nothing typed is lost on "change" */}
    <form
      hidden={verifying}
      method="post"
      className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3"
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
      {(
        [
          ["name", t("სტუდიის სახელი"), { autoComplete: "organization", maxLength: 120 }, "col-span-2"],
          ["city", t("ქალაქი"), { autoComplete: "address-level2", maxLength: 80 }, ""],
          ["phone", t("ტელეფონი"), { type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 40, placeholder: "5XX XX XX XX" }, ""],
          ["contactName", t("ხელმძღვანელი (სახელი, გვარი)"), { autoComplete: "name", maxLength: 120 }, "col-span-2"],
          ["email", t("ელფოსტა"), { type: "email", autoComplete: "email", autoCapitalize: "none", maxLength: 160 }, "col-span-2"],
        ] as const
      ).map(([id, text, props, span]) => (
        <div key={id} className={span}>
          <label className={label} htmlFor={id}>{text}</label>
          <input id={id} name={id} required {...props} className={input} />
        </div>
      ))}
      <div>
        <label className={label} htmlFor="password">{t("პაროლი")}</label>
        <PasswordInput {...eye} id="password" name="password" minLength={8} required autoComplete="new-password" placeholder={t("მინ. 8 სიმბოლო")} className={input} />
      </div>
      <div>
        <label className={label} htmlFor="passwordConfirm">{t("გაიმეორეთ")}</label>
        <PasswordInput {...eye} id="passwordConfirm" name="passwordConfirm" minLength={8} required autoComplete="new-password" className={input} />
      </div>
      <div className="col-span-2">
        <LogoField />
      </div>

      {/* bots only */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {error && (
        <div ref={alert} role="alert" className="col-span-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800">
          {messages[error]}
          {error === "exists" && (
            <span className="mt-1 flex gap-4 font-bold">
              <Link href="/login" className="underline">{t("შესვლა")}</Link>
              <Link href="/forgot-password" className="underline">{t("პაროლის აღდგენა")}</Link>
            </span>
          )}
        </div>
      )}

      <button disabled={!ready || pending} className="btn-red col-span-2 rounded-md py-2.5 text-[14px] font-bold text-white transition-opacity disabled:opacity-60">
        {pending ? t("იგზავნება…") : t("გაგრძელება")}
      </button>
      <p className="col-span-2 text-center text-[11px] text-gray-400">
        <Link href="/privacy" className="underline">{t("კონფიდენციალურობის პოლიტიკა")}</Link>
      </p>
    </form>
    </>
  );
}
