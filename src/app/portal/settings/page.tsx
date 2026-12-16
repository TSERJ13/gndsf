import PageTitle from "@/components/portal/PageTitle";
import { Settings } from "lucide-react";
import PhotoInput from "@/components/PhotoInput";
import { requireStaff } from "@/lib/rbac";
import { changeOwnPassword, sendTestMail, updateOwnClub, checkStorage, saveTerms, saveStream } from "./actions";
import { db } from "@/lib/db";
import DeleteAccountSection from "@/components/DeleteAccountSection";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("პარამეტრები · ადმინი") };
}

const canEditTerms = (role: string) => ["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT"].includes(role);

export default async function AdminSettings({
  searchParams,
}: {
  searchParams: Promise<{ pok?: string; perror?: string; mail?: string; club?: string; photos?: string; docs?: string; derror?: string; terms?: string; stream?: string }>;
}) {
  const t = await getT();
  const user = await requireStaff();
  const { pok, perror, mail, club: clubMsg, photos, docs, derror, terms: termsMsg, stream: streamMsg } = await searchParams;
  const streamUrl = canEditTerms(user.role) ? (await db.siteSetting.findUnique({ where: { key: "live.gc2026" } }))?.value ?? "" : "";
  const termsText = canEditTerms(user.role) ? (await db.siteSetting.findUnique({ where: { key: "terms.text" } }))?.value ?? "" : "";
  const club = user.role === "CLUB_MANAGER" && user.clubId ? await db.club.findUnique({ where: { id: user.clubId } }) : null;
  const canTestMail = user.role === "SUPER_ADMIN" || user.role === "PRESIDENT" || user.role === "VICE_PRESIDENT";

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div className="max-w-md">
      <PageTitle icon={Settings}>{t("პარამეტრები")}</PageTitle>
      <p className="mt-1 text-sm text-neutral-500">{user.email}</p>

      {pok && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {t("პაროლი შეიცვალა.")}
        </p>
      )}
      {perror && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {perror === "wrong" ? t("მიმდინარე პაროლი არასწორია.") : t("ახალი პაროლი მინიმუმ 8 სიმბოლო.")}
        </p>
      )}

      <form action={changeOwnPassword} className="mt-6 space-y-4 rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
        <h2 className="text-[16px] font-bold text-neutral-900">{t("პაროლის შეცვლა")}</h2>
        <div>
          <label className={label} htmlFor="current">{t("მიმდინარე პაროლი")}</label>
          <input id="current" name="current" type="password" required autoComplete="current-password" className={input} />
        </div>
        <div>
          <label className={label} htmlFor="next">{t("ახალი პაროლი")}</label>
          <input id="next" name="next" type="password" minLength={8} required autoComplete="new-password" className={input} />
        </div>
        <button className="rounded-xl bg-[#8B1E0F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
          {t("შეცვლა")}
        </button>
      </form>

      {club && (
        <form action={updateOwnClub} className="mt-6 space-y-4 rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("კლუბის მონაცემები —")}{" "}{club.name}</h2>
          {clubMsg === "ok" && <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{t("შენახულია.")}</p>}
          {clubMsg === "logo" && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{t("ლოგო ვერ აიტვირთა: საჭიროა JPG/PNG/WebP/HEIC სურათი (მაქს. 15 MB).")}</p>}
          {clubMsg === "fields" && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{t("ქალაქი და ქართული სახელი სავალდებულოა; ინგლისურის არჩევისას — ინგლისური სახელიც.")}</p>}
          <div><label className={label} htmlFor="c-name">{t("დასახელება (ქართულად)")}</label><input id="c-name" name="name" required defaultValue={club.name} className={input} /></div>
          <div><label className={label} htmlFor="c-nameEn">{t("დასახელება (ENG)")}</label><input id="c-nameEn" name="nameEn" defaultValue={club.nameEn ?? ""} className={input} /></div>
          <fieldset>
            <legend className={label}>{t("საიტზე გამოჩნდეს")}</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {[
                { v: "ka", l: t("ქართული სახელი") },
                { v: "en", l: t("ინგლისური სახელი") },
              ].map((o) => (
                <label key={o.v} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-300 px-3 py-2.5 text-[14px] font-medium has-[:checked]:border-[#8B1E0F] has-[:checked]:bg-[#8B1E0F]/[0.06] has-[:checked]:text-[#8B1E0F]">
                  <input type="radio" name="nameLang" value={o.v} defaultChecked={(club.nameLang ?? "ka") === o.v} className="accent-[#8B1E0F]" />
                  {o.l}
                </label>
              ))}
            </div>
          </fieldset>
          <div><label className={label} htmlFor="c-city">{t("ქალაქი")}</label><input id="c-city" name="city" required defaultValue={club.city} className={input} /></div>
          <div><label className={label} htmlFor="c-address">{t("მისამართი")}</label><input id="c-address" name="address" defaultValue={club.address ?? ""} className={input} /></div>
          <div><label className={label} htmlFor="c-phone">{t("ტელეფონი")}</label><input id="c-phone" name="phone" defaultValue={club.phone ?? ""} className={input} /></div>
          <div><label className={label} htmlFor="c-email">{t("ელფოსტა")}</label><input id="c-email" name="email" type="email" defaultValue={club.email ?? ""} className={input} /></div>
          <div><label className={label} htmlFor="c-logo">{t("ლოგო")}</label><PhotoInput id="c-logo" name="logo" logo /></div>
          <button className="rounded-xl bg-[#8B1E0F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
        </form>
      )}

      {canEditTerms(user.role) && (
        <form action={saveStream} className="mt-6 space-y-3 rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("საქართველოს თასი 2026 — ტრანსლაცია")}</h2>
          <p className="text-sm text-neutral-500">
            {t("ჩასვით YouTube-ის ეთერის ბმული — გამოჩნდება გვერდზე")} <a href="/georgia-cup-2026" target="_blank" className="text-[#8B1E0F] underline">gndsf.ge/georgia-cup-2026</a>{t(". ცარიელი = „ტრანსლაცია დაიწყება 19 დეკემბერს“.")}
          </p>
          {streamMsg === "ok" && <p className="rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">{t("შენახულია.")}</p>}
          <input name="stream" defaultValue={streamUrl} placeholder="https://www.youtube.com/live/…" className={input} />
          <button className="rounded-xl bg-[#8B1E0F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
        </form>
      )}

      {canEditTerms(user.role) && (
        <form action={saveTerms} className="mt-6 space-y-3 rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("წესები და პირობები")}</h2>
          <p className="text-sm text-neutral-500">
            {t("ჩანს გვერდზე")} <a href="/terms" target="_blank" className="text-[#8B1E0F] underline">gndsf.ge/terms</a> {t("(ტელეფონზე „მეტი“ → „წესები და პირობები“). ცარიელი სტრიქონი ახალ აბზაცს იწყებს. ცარიელს თუ დატოვებთ, ეწერება „მალე დაემატება“.")}
          </p>
          {termsMsg === "ok" && <p className="rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">{t("შენახულია.")}</p>}
          <textarea name="terms" defaultValue={termsText} rows={12} className={`${input} font-[inherit] leading-relaxed`} placeholder={t("ჩასვით წესებისა და პირობების ტექსტი…")} />
          <button className="rounded-xl bg-[#8B1E0F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
        </form>
      )}

      {canTestMail && (
        <form action={checkStorage} className="mt-6 space-y-3 rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("ფაილების ატვირთვის შემოწმება")}</h2>
          <p className="text-sm text-neutral-500">{t("ატვირთავს და წაშლის სატესტო ფაილს ორივე საცავში.")}</p>
          {photos && (
            <ul className="space-y-1 text-sm">
              {[[t("ფოტოები და ლოგოები"), photos], [t("პირადობის დოკუმენტები"), docs ?? "missing"]].map(([k, v]) => (
                <li key={k} className={v === "ok" ? "text-green-700" : "text-red-700"}>
                  {v === "ok" ? "✓" : "✗"} {k}: {v === "ok" ? t("მუშაობს") : v === "missing" ? t("გასაღები არ არის დაყენებული (Vercel)") : t("შეცდომა — დეტალები Vercel-ის logs-შია")}
                </li>
              ))}
            </ul>
          )}
          <button className="rounded-xl bg-[#8B1E0F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#741909]">{t("შემოწმება")}</button>
        </form>
      )}

      {canTestMail && (
        <form action={sendTestMail} className="mt-6 space-y-4 rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("ფოსტის შემოწმება")}</h2>
          <p className="text-sm text-neutral-500">{t("სატესტო წერილი გაიგზავნება no-reply@gndsf.ge-დან.")}</p>
          {mail === "ok" && (
            <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{t("წერილი გაიგზავნა. შეამოწმეთ ფოსტა (Spam-იც).")}</p>
          )}
          {mail === "fail" && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{t("გაგზავნა ვერ მოხერხდა. დეტალები Vercel-ის logs-შია.")}</p>
          )}
          {mail === "bad" && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{t("ელფოსტის მისამართი არასწორია.")}</p>
          )}
          <div>
            <label className={label} htmlFor="to">{t("ვის გავუგზავნოთ")}</label>
            <input id="to" name="to" type="email" required defaultValue={user.email ?? ""} className={input} />
          </div>
          <button className="rounded-xl bg-[#8B1E0F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
            {t("სატესტო წერილის გაგზავნა")}
          </button>
        </form>
      )}

      <DeleteAccountSection tone="light" error={derror} />
    </div>
  );
}
