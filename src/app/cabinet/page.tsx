import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { loadCabinet } from "@/lib/cabinetData";
import { CATEGORY_LABELS, categoryForYear, fmtDate as fmtDateBase } from "@/lib/labels";
import { Page, RankingCard, ResultItem, RED, h2, box } from "./ui";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სპორტსმენის კაბინეტი") };
}

export default async function CabinetHome() {
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const { athlete, rankings, entries, activePoints, bestPlacement } = await loadCabinet();
  const y = new Date().getFullYear();
  const nowCat = categoryForYear(athlete.birthDate, y);
  const nextCat = categoryForYear(athlete.birthDate, y + 1);
  const last = entries.find((e) => e.result);

  return (
    <Page>
      <div className="grid grid-cols-3 gap-2.5">
        {[
          [String(activePoints), t("მოქმედი ქულა")],
          [String(entries.length), t("სტარტი")],
          [bestPlacement ? `#${bestPlacement}` : "—", t("საუკეთესო")],
        ].map(([v, l]) => (
          <div key={l} className={`${box} text-center !px-2`}>
            <div className="tnum text-[24px] font-bold leading-none" style={{ color: RED }}>{v}</div>
            <div className="mt-1.5 text-[10px] font-medium uppercase tracking-wider text-neutral-500">{l}</div>
          </div>
        ))}
      </div>

      <Link href="/cabinet/card" className="block rounded-full bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] py-3.5 text-center text-[15px] font-bold text-white shadow-md">
        {t("ჩემი ციფრული ბარათი →")}
      </Link>

      {nowCat !== nextCat && (
        <p className={`${box} text-[13px] text-neutral-700`}>
          {y + 1}{" "}{t("წლის 1 იანვრიდან გადადიხართ კატეგორიაში:")}<b>{CATEGORY_LABELS[nextCat]}</b>
        </p>
      )}

      <section>
        <h2 className={h2}>{t("ჩემი რეიტინგი")}</h2>
        <div className="space-y-2.5">
          {rankings.slice(0, 2).map((r) => <RankingCard key={r.id} r={r} t={t} />)}
          {rankings.length === 0 && (
            <div className={`${box} text-sm text-neutral-500`}>{t("რეიტინგში ჯერ არ ხართ — პირველი შეჯიბრების შემდეგ აქ გამოჩნდება.")}</div>
          )}
        </div>
        <Link href="/cabinet/rating" className="mt-3 block px-1 text-[13px] font-semibold" style={{ color: RED }}>{t("რეიტინგი და ქულები")} ›</Link>
      </section>

      <section>
        <h2 className={h2}>{t("ბოლო შედეგი")}</h2>
        <ul>{last ? <ResultItem e={last} athleteId={athlete.id} t={t} fmtDate={fmtDate} /> : (
          <li className={`${box} text-sm text-neutral-500`}>{t("შეჯიბრებებში ჯერ არ მიგიღიათ მონაწილეობა.")}</li>
        )}</ul>
        <Link href="/cabinet/results" className="mt-3 block px-1 text-[13px] font-semibold" style={{ color: RED }}>{t("ტურნირების ისტორია")} ›</Link>
      </section>
    </Page>
  );
}
