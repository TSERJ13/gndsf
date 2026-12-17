import PageTitle from "@/components/portal/PageTitle";
import { AlertCircle, Building2, Check, ChevronDown, ExternalLink, EyeOff, FileText, Globe, KeyRound, Radio, Settings, Users, Wrench } from "lucide-react";
import Link from "next/link";
import { clubName } from "@/lib/clubName";
import LogoField from "./LogoField";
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
  const hasMain = !!club || canEditTerms(user.role);
  const canTestMail = user.role === "SUPER_ADMIN" || user.role === "PRESIDENT" || user.role === "VICE_PRESIDENT";

  const input =
    "h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-[14.5px] outline-none transition-colors focus:border-[#8B1E0F] focus:bg-white";
  const label = "mb-1 block text-[12.5px] font-semibold text-neutral-500";
  const sub = "mb-2.5 text-[12px] font-bold uppercase tracking-wider text-neutral-400";
  const btn = "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#8B1E0F] px-5 text-[14px] font-bold text-white transition active:scale-[0.99] hover:bg-[#741909]";
  const card = "overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm";
  const ok = (text: string) => <p className="flex items-center gap-2 rounded-xl bg-green-50 px-3.5 py-2.5 text-[13.5px] text-green-800"><Check size={16} className="shrink-0" />{text}</p>;
  const bad = (text: string) => <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-[13.5px] text-red-800"><AlertCircle size={16} className="shrink-0" />{text}</p>;
  const head = (Icon: typeof Settings, title: string, sub?: React.ReactNode) => (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><Icon size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-neutral-900">{title}</span>
        {sub && <span className="block text-[12px] leading-snug text-neutral-500">{sub}</span>}
      </span>
    </div>
  );
  const fold = (Icon: typeof Settings, title: string, sub: React.ReactNode, open: boolean, body: React.ReactNode) => (
    <details open={open || undefined} className={`group ${card}`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 select-none [&::-webkit-details-marker]:hidden">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><Icon size={18} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-neutral-900">{title}</span>
          <span className="block text-[12px] leading-snug text-neutral-500">{sub}</span>
        </span>
        <ChevronDown size={18} className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-neutral-100 p-4">{body}</div>
    </details>
  );
  const initials = (user.name ?? user.email ?? "?").split(/[\s@]/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageTitle icon={Settings}>{t("პარამეტრები")}</PageTitle>

      <section className={`${card} flex items-center gap-3 px-4 py-3.5`}>
        {club?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={club.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-full border border-neutral-200 object-cover" />
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F] text-[15px] font-bold text-white">{initials}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold text-neutral-900">{club ? clubName(club) : user.name ?? user.email}</span>
          <span className="block truncate text-[12.5px] text-neutral-500">{user.email}</span>
        </span>
        {club && (
          <Link href={`/clubs/${club.id}`} target="_blank" className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-neutral-200 px-3 py-2 text-[12.5px] font-semibold text-neutral-700 hover:border-[#8B1E0F]/40 hover:text-[#8B1E0F]">
            {t("საჯარო გვერდი")}
            <ExternalLink size={13} />
          </Link>
        )}
      </section>

      <div className={hasMain ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]" : "mx-auto grid max-w-xl gap-4"}>
        {hasMain && <div className="min-w-0 space-y-4">

      {club && (
        <form action={updateOwnClub} className={card}>
          {head(Building2, t("სტუდიის მონაცემები"), t("ჩანს საჯარო გვერდზე და კლუბების სიაში"))}
          {(clubMsg === "ok" || clubMsg === "logo" || clubMsg === "fields") && (
            <div className="border-t border-neutral-100 px-4 pt-4">
              {clubMsg === "ok" && ok(t("შენახულია."))}
              {clubMsg === "logo" && bad(t("ლოგო ვერ აიტვირთა: საჭიროა JPG/PNG/WebP/HEIC სურათი (მაქს. 15 MB)."))}
              {clubMsg === "fields" && bad(t("ქალაქი და ქართული სახელი სავალდებულოა; ინგლისურის არჩევისას — ინგლისური სახელიც."))}
            </div>
          )}

          <div className="border-t border-neutral-100 p-4">
            <h3 className={sub}>{t("ლოგო")}</h3>
            <LogoField current={club.logoUrl} />
          </div>

          <div className="space-y-3 border-t border-neutral-100 p-4">
            <h3 className={sub}>{t("დასახელება")}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={label} htmlFor="c-name">{t("ქართულად")}</label><input id="c-name" name="name" required defaultValue={club.name} className={input} /></div>
              <div><label className={label} htmlFor="c-nameEn">{t("ინგლისურად")}</label><input id="c-nameEn" name="nameEn" defaultValue={club.nameEn ?? ""} placeholder="e.g. Elegance Dance Studio" className={input} /></div>
            </div>
            <fieldset>
              <legend className={label}>{t("საიტზე ყველგან გამოჩნდეს")}</legend>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1">
                {[
                  { v: "ka", l: t("ქართული სახელი") },
                  { v: "en", l: t("ინგლისური სახელი") },
                ].map((o) => (
                  <label key={o.v} className="flex h-10 cursor-pointer items-center justify-center rounded-lg text-[13.5px] font-semibold text-neutral-600 transition has-[:checked]:bg-white has-[:checked]:text-[#8B1E0F] has-[:checked]:shadow-sm">
                    <input type="radio" name="nameLang" value={o.v} defaultChecked={(club.nameLang ?? "ka") === o.v} className="sr-only" />
                    {o.l}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="space-y-3 border-t border-neutral-100 p-4">
            <h3 className={sub}>{t("მისამართი")}</h3>
            <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
              <div><label className={label} htmlFor="c-city">{t("ქალაქი")}</label><input id="c-city" name="city" required defaultValue={club.city} className={input} /></div>
              <div><label className={label} htmlFor="c-address">{t("ქუჩა, ნომერი")}</label><input id="c-address" name="address" defaultValue={club.address ?? ""} className={input} /></div>
            </div>
          </div>

          <div className="space-y-3 border-t border-neutral-100 p-4">
            <h3 className={sub}>{t("კონტაქტი")}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={label} htmlFor="c-phone">{t("ტელეფონი")}</label><input id="c-phone" name="phone" type="tel" defaultValue={club.phone ?? ""} placeholder="+995 5__ ___ ___" className={input} /></div>
              <div><label className={label} htmlFor="c-email">{t("ელფოსტა")}</label><input id="c-email" name="email" type="email" defaultValue={club.email ?? ""} className={input} /></div>
            </div>
            <fieldset>
              <legend className={label}>{t("ტელეფონი და ელფოსტა საჯარო გვერდზე")}</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { v: "public", Icon: Globe, l: t("ყველას"), d: t("ნებისმიერ სტუმარს") },
                  { v: "members", Icon: Users, l: t("შესულებს"), d: t("მხოლოდ ავტორიზებულს") },
                  { v: "hidden", Icon: EyeOff, l: t("არავის"), d: t("დამალულია") },
                ].map((o) => (
                  <label key={o.v} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 px-3 py-2.5 transition has-[:checked]:border-[#8B1E0F] has-[:checked]:bg-[#8B1E0F]/[0.05]">
                    <input type="radio" name="contactVisibility" value={o.v} defaultChecked={(club.contactVisibility ?? "members") === o.v} className="sr-only" />
                    <o.Icon size={17} className="shrink-0 text-[#8B1E0F]" />
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-neutral-900">{o.l}</span>
                      <span className="block text-[11.5px] text-neutral-500">{o.d}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="sticky bottom-[84px] z-10 border-t border-neutral-100 bg-white/95 p-4 backdrop-blur md:bottom-0">
            <button className={`${btn} w-full sm:w-auto`}>{t("შენახვა")}</button>
          </div>
        </form>
      )}

      {canEditTerms(user.role) && (
        <form action={saveStream} className={card}>
          {head(Radio, t("საქართველოს თასი 2026 — ტრანსლაცია"), <>{t("ჩასვით YouTube-ის ეთერის ბმული — გამოჩნდება გვერდზე")} <a href="/georgia-cup-2026" target="_blank" className="text-[#8B1E0F] underline">gndsf.ge/georgia-cup-2026</a>{t(". ცარიელი = „ტრანსლაცია დაიწყება 19 დეკემბერს“.")}</>)}
          <div className="space-y-3 border-t border-neutral-100 p-4">
            {streamMsg === "ok" && ok(t("შენახულია."))}
            <div className="flex gap-2">
              <input name="stream" defaultValue={streamUrl} placeholder="https://www.youtube.com/live/…" className={`${input} min-w-0 flex-1`} />
              <button className={btn}>{t("შენახვა")}</button>
            </div>
          </div>
        </form>
      )}

      {canEditTerms(user.role) &&
        fold(
          FileText,
          t("წესები და პირობები"),
          <>{t("ჩანს გვერდზე")} gndsf.ge/terms</>,
          termsMsg === "ok",
          <form action={saveTerms} className="space-y-3">
            {termsMsg === "ok" && ok(t("შენახულია."))}
            <p className="text-[12.5px] text-neutral-500">{t("(ტელეფონზე „მეტი“ → „წესები და პირობები“). ცარიელი სტრიქონი ახალ აბზაცს იწყებს. ცარიელს თუ დატოვებთ, ეწერება „მალე დაემატება“.")}</p>
            <textarea name="terms" defaultValue={termsText} rows={12} className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-3 text-[14px] leading-relaxed outline-none focus:border-[#8B1E0F] focus:bg-white" placeholder={t("ჩასვით წესებისა და პირობების ტექსტი…")} />
            <button className={`${btn} w-full sm:w-auto`}>{t("შენახვა")}</button>
          </form>,
        )}

        </div>}
        <div className={`min-w-0 space-y-4 ${hasMain ? "lg:sticky lg:top-4" : ""}`}>
      {fold(
        KeyRound,
        t("პაროლის შეცვლა"),
        t("მინიმუმ 8 სიმბოლო"),
        !!(pok || perror),
        <form action={changeOwnPassword} className="space-y-3">
          {pok && ok(t("პაროლი შეიცვალა."))}
          {perror && bad(perror === "wrong" ? t("მიმდინარე პაროლი არასწორია.") : t("ახალი პაროლი მინიმუმ 8 სიმბოლო."))}
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={label} htmlFor="current">{t("მიმდინარე პაროლი")}</label><input id="current" name="current" type="password" required autoComplete="current-password" className={input} /></div>
            <div><label className={label} htmlFor="next">{t("ახალი პაროლი")}</label><input id="next" name="next" type="password" minLength={8} required autoComplete="new-password" className={input} /></div>
          </div>
          <button className={`${btn} w-full sm:w-auto`}>{t("შეცვლა")}</button>
        </form>,
      )}

      {canTestMail && (
        <section className={card}>
          {head(Wrench, t("სისტემის შემოწმება"), t("ფაილების საცავი და ფოსტა"))}
          <form action={checkStorage} className="space-y-3 border-t border-neutral-100 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-neutral-900">{t("ფაილების ატვირთვის შემოწმება")}</span>
                <span className="block text-[12px] text-neutral-500">{t("ატვირთავს და წაშლის სატესტო ფაილს ორივე საცავში.")}</span>
              </span>
              <button className="h-10 shrink-0 rounded-xl border border-neutral-200 px-4 text-[13px] font-semibold text-neutral-800 hover:border-[#8B1E0F]/40">{t("შემოწმება")}</button>
            </div>
            {photos && (
              <ul className="space-y-1 text-[13px]">
                {[[t("ფოტოები და ლოგოები"), photos], [t("პირადობის დოკუმენტები"), docs ?? "missing"]].map(([k, v]) => (
                  <li key={k} className={v === "ok" ? "text-green-700" : "text-red-700"}>
                    {v === "ok" ? "✓" : "✗"} {k}: {v === "ok" ? t("მუშაობს") : v === "missing" ? t("გასაღები არ არის დაყენებული (Vercel)") : t("შეცდომა — დეტალები Vercel-ის logs-შია")}
                  </li>
                ))}
              </ul>
            )}
          </form>
          <form action={sendTestMail} className="space-y-3 border-t border-neutral-100 p-4">
            <span className="block text-[14px] font-semibold text-neutral-900">{t("ფოსტის შემოწმება")}</span>
            <span className="-mt-2 block text-[12px] text-neutral-500">{t("სატესტო წერილი გაიგზავნება no-reply@gndsf.ge-დან.")}</span>
            {mail === "ok" && ok(t("წერილი გაიგზავნა. შეამოწმეთ ფოსტა (Spam-იც)."))}
            {mail === "fail" && bad(t("გაგზავნა ვერ მოხერხდა. დეტალები Vercel-ის logs-შია."))}
            {mail === "bad" && bad(t("ელფოსტის მისამართი არასწორია."))}
            <div className="flex gap-2">
              <input aria-label={t("ვის გავუგზავნოთ")} name="to" type="email" required defaultValue={user.email ?? ""} className={`${input} min-w-0 flex-1`} />
              <button className="h-11 shrink-0 rounded-xl border border-neutral-200 px-4 text-[13px] font-semibold text-neutral-800 hover:border-[#8B1E0F]/40">{t("გაგზავნა")}</button>
            </div>
          </form>
        </section>
      )}

      <DeleteAccountSection tone="light" error={derror} />
        </div>
      </div>
    </div>
  );
}
