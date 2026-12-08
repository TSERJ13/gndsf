import { TEN_DANCE_LABEL, tenDance } from "@/lib/tenDance";
import { currentSeason, seasonEnd, seasonStart } from "@/lib/season";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { CATEGORY_LABELS, DISCIPLINE_LABELS, fmtDate as fmtDateBase } from "@/lib/labels";
import { loadMe, fmtPoints } from "@/lib/athleteApp";
import { Band, BandTabs, card } from "../Hero";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("რეიტინგი") };
}

export default async function AthleteRating({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const pointsTab = (await searchParams).tab === "points";
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const { athlete } = await loadMe();

  const [ranks, points, coupleBoards] = await Promise.all([
    db.rankingEntry.findMany({
      where: { computedAt: { gte: seasonStart() }, OR: [{ athleteId: athlete.id }, { partnership: { endDate: null, OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } }] },
      include: { partnership: { include: { leader: true, follower: true } } },
      orderBy: { position: "asc" },
    }),
    db.rankingPoint.findMany({
      where: { athleteId: athlete.id, earnedAt: currentSeason() },
      include: { result: { include: { entry: { include: { event: { include: { competition: true } } } } } } },
      orderBy: { earnedAt: "desc" },
    }),
    db.rankingEntry.findMany({
      where: { computedAt: { gte: seasonStart() }, format: "COUPLE" },
      include: { partnership: { include: { leader: true, follower: true } } },
    }),
  ]);
  const myTen = tenDance(coupleBoards).filter(
    ({ entry: { partnership: p } }) => p && !p.endDate && (p.leaderId === athlete.id || p.followerId === athlete.id),
  );
  const total = points.reduce((s, p) => s + p.points, 0);

  return (
    <div>
      <Band title={t("რეიტინგი")}>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[40px] font-bold leading-none tabular-nums">{fmtPoints(total)}</span>
          <span className="text-[13px] text-white/80">{t("აქტიური ქულა")}</span>
        </div>
        <BandTabs
          label={t("რეიტინგი")}
          tabs={[
            { href: "/athlete/rating", label: t("ჩემი პოზიციები"), on: !pointsTab },
            { href: "/athlete/rating?tab=points", label: t("ქულების ისტორია"), on: pointsTab },
          ]}
        />
      </Band>
      <div className="mx-auto max-w-lg space-y-5 px-4 pt-4">
        {!pointsTab && (
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-wider text-neutral-500">{t("ჩემი პოზიციები")}</h2>
          {ranks.length === 0 && myTen.length === 0 ? (
            <div className={`${card} text-sm text-neutral-500`}>{t("რეიტინგში ჯერ არ ხართ.")}</div>
          ) : (
            <ul className="space-y-2">
              {ranks.map((r) => {
                const up = r.prevPosition === null ? null : r.prevPosition - r.position;
                return (
                  <li key={r.id} className={`${card} flex items-center gap-3`}>
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F] text-[18px] font-bold text-white tabular-nums">{r.position}</div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{CATEGORY_LABELS[r.ageCategory]} · {DISCIPLINE_LABELS[r.discipline]}</div>
                      <div className="truncate text-[12px] text-neutral-500">
                        {r.format === "COUPLE" ? t("წყვილები") : t("სოლო")}
                        {r.partnership && <> · {r.partnership.leader.lastName} / {r.partnership.follower.lastName}</>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold tabular-nums">{fmtPoints(r.totalPoints)}</div>
                      <div className={`text-[12px] font-bold ${up === null ? "text-[#c49a5b]" : up > 0 ? "text-green-600" : up < 0 ? "text-red-600" : "text-neutral-400"}`}>
                        {up === null ? t("ახალი") : up > 0 ? `▲ ${up}` : up < 0 ? `▼ ${-up}` : "—"}
                      </div>
                    </div>
                  </li>
                );
              })}
              {myTen.map(({ entry, total, position }) => (
                <li key={`ten-${entry.id}`} className={`${card} flex items-center gap-3`}>
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F] text-[18px] font-bold text-white tabular-nums">{position}</div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{CATEGORY_LABELS[entry.ageCategory]} · {TEN_DANCE_LABEL}</div>
                    <div className="truncate text-[12px] text-neutral-500">
                      {t("წყვილები")}
                      {entry.partnership && <> · {entry.partnership.leader.lastName} / {entry.partnership.follower.lastName}</>}
                    </div>
                  </div>
                  <div className="font-bold tabular-nums">{fmtPoints(total)}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
        )}

        {pointsTab && (
        <section>
          <h2 className="mb-1 px-1 text-[13px] font-bold uppercase tracking-wider text-neutral-500">{t("ქულების ისტორია")}</h2>
          <p className="mb-2 px-1 text-[12px] text-neutral-500">{t("ქულა ითვლება იმ წლის 31 დეკემბრამდე.")}</p>
          {points.length === 0 ? (
            <div className={`${card} text-sm text-neutral-500`}>{t("აქტიური ქულები არ არის.")}</div>
          ) : (
            <ul className="space-y-2">
              {points.map((p) => {
                const ev = p.result.entry.event;
                const comp = ev.competition;
                return (
                  <li key={p.id} className={`${card} flex items-center gap-3`}>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{t.lang === "en" && comp.nameEn ? comp.nameEn : comp.name}</div>
                      <div className="text-[12px] text-neutral-500">
                        {CATEGORY_LABELS[ev.ageCategory]} · {DISCIPLINE_LABELS[ev.discipline]} · {t("ადგილი")} {p.result.placement}
                      </div>
                      <div className="text-[11px] text-neutral-400">{fmtDate(p.earnedAt)} → {fmtDate(seasonEnd(p.earnedAt))}</div>
                    </div>
                    <div className="text-[18px] font-bold text-[#8B1E0F] tabular-nums">+{fmtPoints(p.points)}</div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        )}
      </div>
    </div>
  );
}
