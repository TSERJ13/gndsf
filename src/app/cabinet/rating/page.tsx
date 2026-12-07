import { getT } from "@/lib/i18n/server";
import { loadCabinet } from "@/lib/cabinetData";
import { fmtDate as fmtDateBase } from "@/lib/labels";
import { Page, RankingCard, RED, h2, box } from "../ui";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("რეიტინგი") };
}

export default async function CabinetRating() {
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const { athlete, rankings, activePoints } = await loadCabinet();
  return (
    <Page title={t("რეიტინგი")}>
      <section>
        <h2 className={h2}>{t("ჩემი რეიტინგი")}</h2>
        <div className="space-y-2.5">
          {rankings.map((r) => <RankingCard key={r.id} r={r} t={t} />)}
          {rankings.length === 0 && (
            <div className={`${box} text-sm text-neutral-500`}>{t("რეიტინგში ჯერ არ ხართ — პირველი შეჯიბრების შემდეგ აქ გამოჩნდება.")}</div>
          )}
        </div>
      </section>

      <section>
        <h2 className={h2}>{t("ქულების დეტალიზაცია")}</h2>
        <div className={`${box} !p-0`}>
          <div className="flex items-center justify-between px-4 pt-3">
            <p className="text-[12.5px] text-neutral-500">{t("მხოლოდ მოქმედი (12 თვის) ქულები.")}</p>
            <div className="tnum text-[15px] font-bold" style={{ color: RED }}>{activePoints}</div>
          </div>
          <ul className="mt-1">
            {athlete.rankingPoints.map((p) => (
              <li key={p.id} className="flex items-center gap-3 border-t border-black/5 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[14.5px] font-semibold leading-snug">{p.result.entry.event.competition.name}</div>
                  <div className="tnum mt-0.5 text-[12px] text-neutral-500">{fmtDate(p.earnedAt)} → {fmtDate(p.validUntil)}</div>
                </div>
                <div className="tnum shrink-0 text-[19px] font-bold" style={{ color: RED }}>+{p.points}</div>
              </li>
            ))}
            {athlete.rankingPoints.length === 0 && (
              <li className="border-t border-black/5 px-4 py-3 text-sm text-neutral-500">{t("მოქმედი ქულები არ არის.")}</li>
            )}
          </ul>
        </div>
      </section>
    </Page>
  );
}
