import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { loadCabinet } from "@/lib/cabinetData";
import { loadUpcoming, daysUntil } from "@/lib/athleteApp";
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
  const { athlete, rankings, entries, activePoints } = await loadCabinet();
  const upcoming = await loadUpcoming();
  const next = upcoming.competitions[0];
  const y = new Date().getFullYear();
  const nowCat = categoryForYear(athlete.birthDate, y);
  const nextCat = categoryForYear(athlete.birthDate, y + 1);
  const done = entries.filter((e) => e.result);
  const count = (n: number) => done.filter((e) => e.result!.placement === n).length;
  const bestRank = rankings[0];
  const when = (n: number) => (n <= 0 ? t("დღეს") : n === 1 ? t("ხვალ") : t.lang === "en" ? `in ${n} days` : `${n} ${t("დღეში")}`);

  return (
    <Page>
      {/* results first */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          [String(activePoints), t("მოქმედი ქულა")],
          [bestRank ? `#${bestRank.position}` : "—", t("რეიტინგი")],
          [String(entries.length), t("სტარტი")],
        ].map(([v, l]) => (
          <div key={l} className={`${box} text-center !px-2`}>
            <div className="tnum text-[24px] font-bold leading-none" style={{ color: RED }}>{v}</div>
            <div className="mt-1.5 text-[10px] font-medium uppercase tracking-wider text-neutral-500">{l}</div>
          </div>
        ))}
      </div>

      <div className={`${box} flex items-center justify-around`}>
        {[["#c8a24a", 1], ["#9aa0a6", 2], ["#b0743a", 3]].map(([c, n]) => (
          <div key={String(n)} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full text-[14px] font-bold text-white" style={{ background: String(c) }}>{n}</span>
            <span className="tnum text-[22px] font-bold">{count(Number(n))}</span>
          </div>
        ))}
      </div>

      <section>
        <h2 className={h2}>{t("ბოლო შედეგები")}</h2>
        <ul className="space-y-2.5">
          {done.slice(0, 3).map((e) => <ResultItem key={e.id} e={e} athleteId={athlete.id} t={t} fmtDate={fmtDate} />)}
          {done.length === 0 && <li className={`${box} text-sm text-neutral-500`}>{t("შეჯიბრებებში ჯერ არ მიგიღიათ მონაწილეობა.")}</li>}
        </ul>
        <Link href="/cabinet/results" className="mt-3 block px-1 text-[13px] font-semibold" style={{ color: RED }}>{t("ტურნირების ისტორია")} ›</Link>
      </section>

      <section>
        <h2 className={h2}>{t("შემდეგი შეჯიბრება")}</h2>
        {next ? (
          <Link href="/cabinet/calendar" className={`${box} flex items-center gap-3.5`}>
            <div className="w-14 shrink-0 rounded-xl py-1.5 text-center text-white" style={{ background: RED }}>
              <div className="tnum text-[20px] font-bold leading-none">{next.date.getDate()}</div>
              <div className="mt-0.5 text-[10px] font-semibold uppercase text-white/80">
                {new Intl.DateTimeFormat(t.lang === "en" ? "en-GB" : "ka-GE", { month: "short" }).format(next.date)}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-bold leading-snug">{t.lang === "en" && next.titleEn ? next.titleEn : next.title}</div>
              <div className="mt-0.5 text-[12.5px] text-neutral-500">{next.city} · {when(daysUntil(next.date))}</div>
            </div>
            <span className="text-neutral-400">›</span>
          </Link>
        ) : (
          <div className={`${box} text-sm text-neutral-500`}>{t("უახლოეს დროს შეჯიბრება არ არის.")}</div>
        )}
        <Link href="/cabinet/calendar" className="mt-3 block px-1 text-[13px] font-semibold" style={{ color: RED }}>{t("ტურნირების კალენდარი")} ›</Link>
      </section>

      {rankings.length > 0 && (
        <section>
          <h2 className={h2}>{t("ჩემი რეიტინგი")}</h2>
          <div className="space-y-2.5">{rankings.slice(0, 2).map((r) => <RankingCard key={r.id} r={r} t={t} />)}</div>
          <Link href="/cabinet/rating" className="mt-3 block px-1 text-[13px] font-semibold" style={{ color: RED }}>{t("რეიტინგი და ქულები")} ›</Link>
        </section>
      )}

      {nowCat !== nextCat && (
        <p className={`${box} text-[13px] text-neutral-700`}>
          {y + 1}{" "}{t("წლის 1 იანვრიდან გადადიხართ კატეგორიაში:")}<b>{CATEGORY_LABELS[nextCat]}</b>
        </p>
      )}

      <Link href="/cabinet/card" className="block rounded-full bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] py-3.5 text-center text-[15px] font-bold text-white shadow-md">
        {t("ჩემი ციფრული ბარათი →")}
      </Link>
    </Page>
  );
}
