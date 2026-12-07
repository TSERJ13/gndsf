import Link from "next/link";
import PhotoInput from "@/components/PhotoInput";
import LangSwitch from "@/components/LangSwitch";
import { getT } from "@/lib/i18n/server";
import { loadCabinet } from "@/lib/cabinetData";
import { CATEGORY_LABELS, categoryFor, fmtDate as fmtDateBase } from "@/lib/labels";
import { changeOwnPassword } from "@/app/portal/settings/actions";
import { uploadPhoto } from "../actions";
import { Page, box, h2, input, btn } from "../ui";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("პროფილი") };
}

export default async function CabinetProfile({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; pok?: string; perror?: string }>;
}) {
  const t = await getT();
  const { ok, error, pok, perror } = await searchParams;
  const { athlete, currentClub, activePartner } = await loadCabinet();
  const row = "flex justify-between gap-4 border-b border-black/5 py-2.5 text-[14px] last:border-0";
  const k = "text-neutral-500";

  return (
    <Page title={t("პროფილი")}>
      <section>
        <h2 className={h2}>{t("ჩემი მონაცემები")}</h2>
        <div className={box}>
          <div className={row}><span className={k}>GID</span><span className="tnum">{athlete.gid}</span></div>
          <div className={row}><span className={k}>{t("დაბადების თარიღი")}</span><span>{fmtDateBase(athlete.birthDate, t.lang)}</span></div>
          <div className={row}><span className={k}>{t("ასაკობრივი კატეგორია")}</span><span>{CATEGORY_LABELS[categoryFor(athlete.birthDate)]}</span></div>
          <div className={row}><span className={k}>{t("კლუბი")}</span><span className="text-right">{currentClub?.name ?? "—"}</span></div>
          <div className={row}><span className={k}>{t("პარტნიორი:")}</span><span className="text-right">{activePartner ? `${activePartner.firstName} ${activePartner.lastName}` : "—"}</span></div>
          <div className={row}><span className={k}>{t("ენა")}</span><LangSwitch tone="light" /></div>
        </div>
      </section>

      <section>
        <h2 className={h2}>{t("ფოტოს ატვირთვა")}</h2>
        <div className={box}>
          {ok === "photo" && <p className="mb-3 text-sm text-green-700">{t("ფოტო განახლდა.")}</p>}
          {error && (
            <p className="mb-3 text-sm text-red-700">
              {error === "type" ? t("დაშვებულია მხოლოდ JPG, PNG ან WebP.")
                : error === "size" ? t("ფაილი 4 MB-ზე დიდია.")
                : error === "storage" ? t("ფოტოს ატვირთვა დროებით მიუწვდომელია — მიმართეთ ფედერაციას.")
                : t("აირჩიეთ ფაილი.")}
            </p>
          )}
          <form action={uploadPhoto} className="space-y-3">
            <PhotoInput className="w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-[#f6f3f1] file:px-4 file:py-2 file:font-semibold" />
            <button className={btn}>{t("ფოტოს ატვირთვა")}</button>
          </form>
        </div>
      </section>

      <section>
        <h2 className={h2}>{t("პაროლის შეცვლა")}</h2>
        <div className={box}>
          {pok && <p className="mb-3 text-sm text-green-700">{t("პაროლი შეიცვალა.")}</p>}
          {perror && (
            <p className="mb-3 text-sm text-red-700">
              {perror === "wrong" ? t("მიმდინარე პაროლი არასწორია.") : t("ახალი პაროლი მინიმუმ 8 სიმბოლო.")}
            </p>
          )}
          <form action={changeOwnPassword} className="space-y-3">
            <input type="hidden" name="back" value="/cabinet/profile" />
            <input name="current" type="password" required autoComplete="current-password" placeholder={t("მიმდინარე პაროლი")} className={input} />
            <input name="next" type="password" minLength={8} required autoComplete="new-password" placeholder={t("ახალი პაროლი")} className={input} />
            <button className={btn}>{t("შეცვლა")}</button>
          </form>
        </div>
      </section>

      {athlete.documents.length > 0 && (
        <section>
          <h2 className={h2}>{t("ჩემი დოკუმენტები")}</h2>
          <ul className={`${box} !p-0`}>
            {athlete.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 border-t border-black/5 px-4 py-3 text-sm first:border-0">
                <a href={d.url} target="_blank" className="min-w-0 truncate font-medium">{d.name}</a>
                <span className="tnum shrink-0 text-xs text-neutral-400">{fmtDateBase(d.createdAt, t.lang)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2.5">
        <Link href="/privacy" className={`${box} flex items-center justify-between font-semibold`}>
          {t("კონფიდენციალურობის პოლიტიკა")}<span className="text-neutral-400">›</span>
        </Link>
        <Link href="/cabinet/delete" className={`${box} flex items-center justify-between font-semibold text-red-700`}>
          {t("ანგარიშის წაშლა")}<span className="text-red-300">›</span>
        </Link>
      </section>
    </Page>
  );
}
