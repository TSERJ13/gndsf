"use client";
import Select from "@/components/Select";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import PhotoInput from "@/components/PhotoInput";
import { COUNTRY_KA } from "@/lib/countries";
import { useLang } from "@/lib/i18n/client";
import CountryPicker from "@/components/CountryPicker";
import VerifiedField from "@/app/studio/apply/VerifiedField";
import { englishName } from "@/lib/translit";
import { CATEGORY_LABELS, categoryForYear } from "@/lib/labels";
import { checkExistingAthlete, createAthlete, type CreateAthleteError, type ExistingWhere } from "./actions";
import { checkAthleteCode, sendAthleteCode } from "./verify";
import { useT } from "@/lib/i18n/client";

// 16px on phones keeps iPhone from zooming into the field.
const input =
  "mt-1 w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-[16px] text-gray-900 outline-none transition-colors focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15 md:text-[15px]";
const label = "text-[13px] font-medium text-gray-600";

const MESSAGES: Record<CreateAthleteError, string> = {
  club: "აირჩიეთ კლუბი.",
  fields: "შეავსეთ ყველა სავალდებულო ველი.",
  contact: "შეიყვანეთ საკონტაქტო პირის მონაცემები.",
  verify: "ჯერ დაამოწმეთ ტელეფონი და ელფოსტა კოდით.",
  exists: "ეს სპორტსმენი უკვე არის ბაზაში",
  failed: "ვერ გაიგზავნა. სცადეთ თავიდან.",
};

// ISO 3166-1 alpha-2 codes; the names come from the browser in Georgian.
const REGIONS = "AF AL DZ AD AO AR AM AU AT AZ BH BD BY BE BA BR BG CA CL CN CO HR CY CZ DK EG EE FI FR GE DE GR HU IS IN ID IR IQ IE IL IT JP JO KZ KE XK KW KG LV LB LT LU MT MX MD ME MA NL NZ NG MK NO PK PL PT QA RO RU SA RS SK SI ZA KR ES SE CH SY TJ TH TR TM UA AE GB US UZ VN".split(" ");
const FIRST = ["GE", "AM", "AZ", "TR", "RU", "UA"];

function useCountries() {
  const lang = useLang();
  return useMemo(() => {
    const en = new Intl.DisplayNames(["en"], { type: "region" });
    const enName = (c: string) => (c === "XK" ? "Kosovo" : en.of(c) ?? c);
    const kaName = (c: string) => COUNTRY_KA[c] ?? enName(c);
    const name = lang === "en" ? enName : kaName;
    const other = lang === "en" ? kaName : enName;
    const mk = (c: string) => ({ code: c, name: name(c), en: other(c) });
    const rest = REGIONS.filter((c) => !FIRST.includes(c)).map(mk).sort((a, b) => a.name.localeCompare(b.name, lang === "en" ? "en" : "ka"));
    return { top: FIRST.map(mk), rest, name };
  }, [lang]);
}

// Same rule as isMinor() on the server: under 18 on today's date.
function ageOf(birth: string): number | null {
  const d = new Date(birth);
  if (!birth || Number.isNaN(+d) || d > new Date()) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) age--;
  return age;
}

// WDSF age group: depends on the year the athlete turns an age (this year minus birth year).
function wdsfGroup(birth: string): string | null {
  const year = Number(birth.slice(0, 4));
  if (!birth || !year || ageOf(birth) === null) return null;
  return CATEGORY_LABELS[categoryForYear(new Date(year, 0, 1), new Date().getFullYear())];
}

function Progress({ at, names }: { at: number; names: string[] }) {
  return (
    <ol className="flex items-center">
      {names.map((name, i) => (
        <li key={name} className={`flex items-center ${i < names.length - 1 ? "flex-1" : ""}`}>
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold ${i < at ? "bg-green-600 text-white" : i === at ? "bg-[#8B1E0F] text-white" : "bg-gray-200 text-gray-500"}`}>{i < at ? "✓" : i + 1}</span>
          <span className={`ml-2 hidden text-[13px] font-bold sm:inline ${i === at ? "text-gray-900" : "text-gray-400"}`}>{name}</span>
          {i < names.length - 1 && <span className={`mx-3 h-0.5 flex-1 ${i < at ? "bg-green-600" : "bg-gray-200"}`} />}
        </li>
      ))}
    </ol>
  );
}

function Card({ title, hint, hidden, children }: { title: string; hint?: string; hidden: boolean; children: React.ReactNode }) {
  return (
    <section hidden={hidden} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm md:p-6">
      <h2 className="text-[17px] font-bold text-gray-900">{title}</h2>
      {hint && <p className="mt-1 text-[13px] text-gray-500">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function AthleteForm({
  clubs,
  clubName,
  autoApprove,
}: {
  /** federation staff pick the club; club managers always register into their own */
  clubs?: { id: string; name: string }[];
  clubName?: string;
  autoApprove: boolean;
}) {
  const t = useT();
  const formEl = useRef<HTMLFormElement>(null);
  const alertEl = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<{ code: CreateAthleteError; gid?: string; where?: ExistingWhere; id?: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [pending, start] = useTransition();
  const [photo, setPhoto] = useState<string | null>(null);

  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [firstEn, setFirstEn] = useState("");
  const [lastEn, setLastEn] = useState("");
  const [enEdited, setEnEdited] = useState({ first: false, last: false });
  const [birth, setBirth] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "">("");
  const [citizenship, setCitizenship] = useState("GE");
  const countries = useCountries();
  const [emailId, setEmailId] = useState("");
  const [phoneId, setPhoneId] = useState("");

  const age = ageOf(birth);
  const minor = age !== null && age < 18;
  const group = wdsfGroup(birth);

  // The codes belong to the contact person, who changes when the birth date crosses 18.
  useEffect(() => {
    setEmailId("");
    setPhoneId("");
  }, [minor]);
  useEffect(() => {
    alertEl.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  const field = (name: string) => (formEl.current?.elements.namedItem(name) as HTMLInputElement | null)?.value.trim() ?? "";
  const go = (to: number) => {
    setError(null);
    setStep(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const next = () => {
    if (step === 0) {
      if (!first || !last || age === null || !gender || !field("personalNumber")) return setError({ code: "fields" });
      if (citizenship === "GE" && !/^\d{11}$/.test(field("personalNumber"))) return setError({ code: "fields" });
      // already in the database (active, archived or without a studio)? — tell before any code is sent
      setChecking(true);
      checkExistingAthlete({ personalNumber: field("personalNumber"), firstName: first, lastName: last, birthDate: birth })
        .then((found) => (found ? setError({ code: "exists", ...found }) : go(1)))
        .catch(() => go(1))
        .finally(() => setChecking(false));
      return;
    }
    if (step === 1) {
      if (minor && !field("parentName")) return setError({ code: "fields" });
      if (!emailId || !phoneId) return setError({ code: "verify" });
    }
    go(step + 1);
  };

  const emailKey = minor ? "parentEmail" : "email";
  const phoneKey = minor ? "parentPhone" : "phone";
  const names = [t("ათლეტი"), t("საკონტაქტო"), t("დადასტურება")];
  const genderLabel = gender === "MALE" ? t("მამრობითი") : gender === "FEMALE" ? t("მდედრობითი") : "—";

  return (
    <div className="mx-auto max-w-3xl">
      <Progress at={step} names={names} />
      <form
        ref={formEl}
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          if (step < 2) return next(); // Enter moves on instead of sending
          const data = new FormData(e.currentTarget);
          data.set("emailId", emailId);
          data.set("phoneId", phoneId);
          setError(null);
          start(async () => {
            try {
              // On success the action redirects to the new athlete's page.
              const result = await createAthlete(data);
              if (result && "error" in result) setError({ code: result.error, gid: result.gid, where: result.where, id: result.id });
            } catch (err) {
              // a redirect is thrown by Next and must pass through
              if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw err;
              setError({ code: "failed" });
            }
          });
        }}
      >
        <Card hidden={step !== 0} title={t("ათლეტი")} >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[130px_minmax(0,1fr)] md:gap-6">
            <div className="flex justify-center md:items-start">
              <label className="group flex cursor-pointer flex-col items-center gap-1.5 text-center">
                <span className="relative">
                  <span className={`flex h-24 w-24 items-center md:h-28 md:w-28 justify-center overflow-hidden rounded-full border-2 bg-gray-50 text-[30px] text-gray-400 group-focus-within:ring-2 group-focus-within:ring-[#8B1E0F]/30 ${photo ? "border-green-500" : "border-dashed border-gray-300"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : "+"}
                  </span>
                  {photo && <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-green-600 text-[12px] font-bold text-white">✓</span>}
                </span>
                <span className={`text-[12px] font-medium ${photo ? "text-green-700" : "text-gray-700"}`}>{photo ? t("ფოტო არჩეულია") : t("ფოტოს ატვირთვა")}</span>
                {!photo && <span className="text-[11px] text-gray-400">{t("არასავალდებულო")}</span>}
                <PhotoInput id="photo" className="sr-only" hidePreview onPreview={setPhoto} />
              </label>
            </div>

            <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={label} htmlFor="firstName">{t("სახელი")}</label>
                <input
                  id="firstName" name="firstName" required maxLength={60} autoComplete="off" value={first} className={input}
                  onChange={(e) => {
                    setFirst(e.target.value);
                    if (!enEdited.first) setFirstEn(englishName(e.target.value));
                  }}
                />
              </div>
              <div>
                <label className={label} htmlFor="lastName">{t("გვარი")}</label>
                <input
                  id="lastName" name="lastName" required maxLength={60} autoComplete="off" value={last} className={input}
                  onChange={(e) => {
                    setLast(e.target.value);
                    if (!enEdited.last) setLastEn(englishName(e.target.value));
                  }}
                />
              </div>
              <div>
                <label className={label} htmlFor="firstNameEn">{t("სახელი ინგლისურად")}</label>
                <input id="firstNameEn" name="firstNameEn" maxLength={60} value={firstEn} className={input} onChange={(e) => (setFirstEn(e.target.value), setEnEdited((s) => ({ ...s, first: true })))} />
              </div>
              <div>
                <label className={label} htmlFor="lastNameEn">{t("გვარი ინგლისურად")}</label>
                <input id="lastNameEn" name="lastNameEn" maxLength={60} value={lastEn} className={input} onChange={(e) => (setLastEn(e.target.value), setEnEdited((s) => ({ ...s, last: true })))} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <span className={label}>{t("სქესი")}</span>
                <div className="mt-1 inline-flex h-[42px] w-full overflow-hidden rounded-md border border-gray-300 sm:w-auto">
                  {([["MALE", t("მამრობითი")], ["FEMALE", t("მდედრობითი")]] as const).map(([v, text]) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={gender === v}
                      onClick={() => setGender(v)}
                      className={`flex-1 px-4 text-[14px] font-medium transition-colors sm:flex-none ${gender === v ? "bg-[#8B1E0F] text-white" : "bg-white text-gray-700 hover:bg-gray-50"} ${v === "FEMALE" ? "border-l border-gray-300" : ""}`}
                    >
                      {text}
                    </button>
                  ))}
                </div>
                <input type="hidden" name="gender" value={gender} />
              </div>
              <div>
                <label className={label} htmlFor="citizenship">{t("მოქალაქეობა")}</label>
                <CountryPicker id="citizenship" name="citizenship" value={citizenship} onChange={setCitizenship} top={countries.top} rest={countries.rest} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={label} htmlFor="birthDate">{t("დაბადების თარიღი")}</label>
                <input id="birthDate" name="birthDate" type="date" required value={birth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setBirth(e.target.value)} className={input} />
                {age !== null && <p className="mt-1 text-[12px] text-gray-500">{age} {t("წლის")}{minor ? t(" · არასრულწლოვანი") : ""}</p>}
                {group && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#8B1E0F]/10 px-3 py-1 text-[13px] font-bold text-[#8B1E0F]">
                    WDSF: {t(group)}
                  </p>
                )}
              </div>
              <div>
                <label className={label} htmlFor="personalNumber">{citizenship === "GE" ? t("პირადი ნომერი") : t("პირადობის ან პასპორტის ნომერი")}</label>
                <input id="personalNumber" name="personalNumber" required inputMode={citizenship === "GE" ? "numeric" : "text"} maxLength={citizenship === "GE" ? 11 : 20} pattern={citizenship === "GE" ? "[0-9]{11}" : undefined} title={citizenship === "GE" ? t("პირადი ნომერი: 11 ციფრი") : undefined} autoComplete="off" className={`${input} ${citizenship === "GE" ? "" : "uppercase"}`} />
              </div>
            </div>
            </div>
          </div>
        </Card>

        <Card
          hidden={step !== 1}
          title={minor ? t("მშობლის / მეურვის კონტაქტი") : t("ათლეტის კონტაქტი")}
          hint={minor ? t("ათლეტი 18 წლამდეა, ამიტომ კონტაქტი მშობლის უნდა იყოს. ტელეფონსა და ელფოსტას კოდით დავამოწმებთ.") : t("ტელეფონსა და ელფოსტას კოდით დავამოწმებთ. ათლეტი ამ ელფოსტაზე მიიღებს კაბინეტის მოსაწვევს.")}
        >
          <div className="space-y-5">
            {minor && (
              <div>
                <label className={label} htmlFor="parentName">{t("მშობლის სახელი და გვარი")}</label>
                <input id="parentName" name="parentName" maxLength={120} autoComplete="off" className={input} />
              </div>
            )}
            <VerifiedField
              key={`${minor}-phone`} channel="phone" fieldName={phoneKey} label={t("ტელეფონი")} inputClass={input}
              onVerified={setPhoneId} send={sendAthleteCode} check={checkAthleteCode}
              type="tel" inputMode="tel" autoComplete="off" maxLength={40} placeholder="5XX XX XX XX"
            />
            <VerifiedField
              key={`${minor}-email`} channel="email" fieldName={emailKey} label={t("ელფოსტა")} inputClass={input}
              onVerified={setEmailId} send={sendAthleteCode} check={checkAthleteCode}
              type="email" autoComplete="off" autoCapitalize="none" maxLength={160}
            />
          </div>
        </Card>

        <Card hidden={step !== 2} title={t("დადასტურება")} hint={autoApprove ? t("ათლეტი დაუყოვნებლივ დამტკიცდება და მიიღებს GID-ს.") : t("განაცხადი გაეგზავნება ფედერაციას. დამტკიცების შემდეგ ათლეტი მიიღებს GID-ს და E-CARD-ს.")}>
          <div className="space-y-5">
            <dl className="divide-y divide-gray-100 rounded-xl border border-gray-200 text-[14px]">
              {[
                [t("ათლეტი"), `${first} ${last}`.trim() || "—"],
                [t("ინგლისურად"), `${firstEn} ${lastEn}`.trim() || "—"],
                [t("სქესი"), genderLabel],
                [t("მოქალაქეობა"), countries.name(citizenship)],
                [t("WDSF კატეგორია"), group ?? "—"],
                [t("დაბადება"), birth ? `${birth.split("-").reverse().join(".")}${age !== null ? ` (${age} ${t("წ")}.)` : ""}` : "—"],
                [minor ? t("მშობელი") : t("კონტაქტი"), step === 2 ? [minor ? field("parentName") : "", field(phoneKey), field(emailKey)].filter(Boolean).join(" · ") : ""],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="text-right font-medium text-gray-900">{v}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                <dt className="text-gray-500">{t("ტელეფონი და ელფოსტა")}</dt>
                <dd className="flex items-center gap-1.5 font-medium text-green-700">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-600 text-[12px] font-bold text-white">✓</span>
                  {t("დადასტურებულია")}
                </dd>
              </div>
            </dl>

            {clubs ? (
              <div>
                <label className={label} htmlFor="clubId">{t("კლუბი")}</label>
                <Select id="clubId" name="clubId" required className={input}>
                  {clubs.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
              </div>
            ) : (
              <div>
                <span className={label}>{t("კლუბი")}</span>
                <div className={`${input} bg-gray-50 text-gray-700`}>{clubName ?? "—"}</div>
              </div>
            )}
            <p className="text-[12px] text-gray-500">{t("შემდეგ ნაბიჯზე ატვირთავთ დაბადების მოწმობას ან პირადობას.")}</p>
          </div>
        </Card>

        {error && (
          <div ref={alertEl} role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[14px] text-red-800">
            {t(MESSAGES[error.code])}
            {error.code === "exists" && error.gid ? ` (${error.gid}). ` : ""}
            {error.code === "exists" && (error.where === "archived"
              ? t("ის არქივშია — ახალი რეგისტრაცია საჭირო არ არის, ის აღდგება.")
              : error.where === "nostudio"
                ? t("ის ამჟამად სტუდიის გარეშეა — შეგიძლიათ სტუდიაში ჩასვათ.")
                : t("თუ სხვა კლუბშია, გამოიყენეთ ტრანსფერი") + ".")}
            {error.code === "exists" && error.where !== "club" && (error.id ? (
              <Link href={`/portal/archive?q=${encodeURIComponent(error.gid ?? "")}`} className="ml-1 font-semibold underline">{t("არქივში ნახვა")}</Link>
            ) : (
              <span className="ml-1">{t("აღსადგენად მიმართეთ ფედერაციას.")}</span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          {step > 0 ? (
            <button type="button" onClick={() => go(step - 1)} className="rounded-lg px-4 py-2.5 text-[14px] font-semibold text-gray-600 hover:bg-gray-100">{t("← უკან")}</button>
          ) : (
            <Link href="/portal/athletes" className="rounded-lg px-4 py-2.5 text-[14px] font-semibold text-gray-600 hover:bg-gray-100">{t("გაუქმება")}</Link>
          )}
          {step < 2 ? (
            <button type="button" onClick={next} disabled={checking} className="rounded-lg bg-[#8B1E0F] px-7 py-2.5 text-[15px] font-bold text-white hover:bg-[#741909] disabled:opacity-60">{checking ? t("მოწმდება…") : t("შემდეგი →")}</button>
          ) : (
            <button disabled={pending} className="rounded-lg bg-[#8B1E0F] px-7 py-2.5 text-[15px] font-bold text-white transition-opacity hover:bg-[#741909] disabled:opacity-60">
              {pending ? t("იგზავნება…") : autoApprove ? t("რეგისტრაცია") : t("განაცხადის გაგზავნა")}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
