import PhotoInput from "@/components/PhotoInput";
import DeleteAccountSection from "@/components/DeleteAccountSection";
import LangSwitch from "@/components/LangSwitch";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { CATEGORY_LABELS, categoryFor, fmtDate as fmtDateBase } from "@/lib/labels";
import { loadMe } from "@/lib/athleteApp";
import { changeOwnPassword } from "@/app/portal/settings/actions";
import { db } from "@/lib/db";
import { Avatar, Band, BandTabs, card } from "../Hero";
import { appLogout, appUploadPhoto } from "./actions";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("პროფილი") };
}

export default async function AthleteProfile({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; ok?: string; error?: string; pok?: string; perror?: string; derror?: string }>;
}) {
  const t = await getT();
  const { tab, ok, error, pok, perror, derror } = await searchParams;
  // form results (photo / password / delete errors) come back to this page and belong to the settings tab
  const settings = tab === "settings" || (tab !== "info" && !!(ok || error || pok || perror || derror));
  const { athlete, club, partner } = await loadMe();
  const documents = await db.athleteDocument.findMany({ where: { athleteId: athlete.id }, orderBy: { createdAt: "desc" } });
  const row = "flex justify-between gap-4 border-b border-black/5 py-2.5 text-[14px] last:border-0";
  const input = "mt-1 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-[16px] outline-none focus:border-[#8B1E0F]";
  const btn = "btn-red rounded-full px-6 py-3 text-[15px] font-bold text-white";

  return (
    <div>
      <Band title={t("პროფილი")}>
        <div className="mt-4 flex items-center gap-4">
          <Avatar url={athlete.photoUrl} name={athlete.firstName} size={64} />
          <div>
            <div className="text-[18px] font-bold">{athlete.firstName} {athlete.lastName}</div>
            <div className="text-[13px] text-white/80">GID {athlete.gid}</div>
          </div>
        </div>
        <BandTabs
          label={t("პროფილი")}
          tabs={[
            { href: "/athlete/profile", label: t("მონაცემები"), on: !settings },
            { href: "/athlete/profile?tab=settings", label: t("პარამეტრები"), on: settings },
          ]}
        />
      </Band>

      <div className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {!settings && (<>
        <section className={card}>
          <div className={row}><span className="text-neutral-500">{t("დაბადების თარიღი")}</span><span>{fmtDateBase(athlete.birthDate, t.lang)}</span></div>
          <div className={row}><span className="text-neutral-500">{t("ასაკობრივი კატეგორია")}</span><span>{CATEGORY_LABELS[categoryFor(athlete.birthDate)]}</span></div>
          <div className={row}><span className="text-neutral-500">{t("კლუბი")}</span><span className="text-right">{clubDisplay(club) ?? "—"}</span></div>
          <div className={row}><span className="text-neutral-500">{t("პარტნიორი:")}</span><span className="text-right">{partner ? `${partner.firstName} ${partner.lastName}` : "—"}</span></div>
          <div className={row}><span className="text-neutral-500">{t("ენა")}</span><LangSwitch tone="light" /></div>
        </section>

        {athlete.status === "APPROVED" && (
          <Link href={`/athletes/${athlete.id}`} className={`${card} flex items-center justify-between font-semibold`}>
            {t("ჩემი საჯარო პროფილი →")}
          </Link>
        )}

        {documents.length > 0 && (
          <section className={card}>
            <h2 className="font-bold">{t("ჩემი დოკუმენტები")}</h2>
            <ul className="mt-2">
              {documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 border-b border-black/5 py-2.5 text-[14px] last:border-0">
                  <a href={d.url} target="_blank" rel="noreferrer" className="min-w-0 truncate font-medium">{d.name}</a>
                  <span className="shrink-0 text-xs text-neutral-400">{fmtDateBase(d.createdAt, t.lang)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        </>)}

        {settings && (<>
        <section className={card}>
          <h2 className="font-bold">{t("ფოტოს ატვირთვა")}</h2>
          {ok === "photo" && <p className="mt-2 text-sm text-green-700">{t("ფოტო განახლდა.")}</p>}
          {error && <p className="mt-2 text-sm text-red-700">{t("ფოტოს ატვირთვა ვერ მოხერხდა.")}</p>}
          <form action={appUploadPhoto} className="mt-3 space-y-3">
            <PhotoInput className="w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-[#f6f3f1] file:px-4 file:py-2 file:font-semibold" />
            <button className={btn}>{t("ფოტოს ატვირთვა")}</button>
          </form>
        </section>

        <section className={card}>
          <h2 className="font-bold">{t("პაროლის შეცვლა")}</h2>
          {pok && <p className="mt-2 text-sm text-green-700">{t("პაროლი შეიცვალა.")}</p>}
          {perror && <p className="mt-2 text-sm text-red-700">{perror === "wrong" ? t("მიმდინარე პაროლი არასწორია.") : t("ახალი პაროლი მინიმუმ 8 სიმბოლო.")}</p>}
          <form action={changeOwnPassword} className="mt-3 space-y-3">
            <input type="hidden" name="back" value="/athlete/profile" />
            <input name="current" type="password" required autoComplete="current-password" placeholder={t("მიმდინარე პაროლი")} className={input} />
            <input name="next" type="password" minLength={8} required autoComplete="new-password" placeholder={t("ახალი პაროლი")} className={input} />
            <button className={btn}>{t("შეცვლა")}</button>
          </form>
        </section>

        <form action={appLogout}>
          <button className="w-full rounded-full border border-[#8B1E0F] py-3 text-[15px] font-bold text-[#8B1E0F]">{t("გასვლა")}</button>
        </form>

        <p className="text-center text-sm text-neutral-500">
          <Link className="underline" href="/privacy">{t("კონფიდენციალურობის პოლიტიკა")}</Link>
        </p>
        <DeleteAccountSection isAthlete error={derror} backTo="/athlete/profile" />
        </>)}
      </div>
    </div>
  );
}
