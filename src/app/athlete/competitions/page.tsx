import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { CATEGORY_LABELS, DISCIPLINE_LABELS, fmtDate as fmtDateBase } from "@/lib/labels";
import { loadMe } from "@/lib/athleteApp";
import { Band, card } from "../Hero";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("შეჯიბრებები") };
}

export default async function AthleteCompetitions() {
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const { athlete } = await loadMe();
  const now = new Date();

  const [entries, upcoming] = await Promise.all([
    db.entry.findMany({
      where: { OR: [{ athleteId: athlete.id }, { partnership: { OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } }] },
      include: { event: { include: { competition: true } }, partnership: { include: { leader: true, follower: true } }, result: true },
      orderBy: { event: { competition: { startDate: "desc" } } },
    }),
    db.calendarEvent.findMany({ where: { date: { gte: new Date(now.getTime() - 864e5) } }, orderBy: { date: "asc" }, take: 20 }),
  ]);

  return (
    <div>
      <Band title={t("შეჯიბრებები")} />
      <div className="space-y-5 px-4 pt-4">
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-wider text-neutral-500">{t("კალენდარი")}</h2>
          {upcoming.length === 0 ? (
            <div className={`${card} text-sm text-neutral-500`}>{t("კალენდარი ცარიელია.")}</div>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((e) => (
                <li key={e.id} className={`${card} flex items-center gap-3`}>
                  <div className="w-14 shrink-0 rounded-lg bg-[#f6f3f1] py-1.5 text-center">
                    <div className="text-[18px] font-bold leading-none text-[#8B1E0F]">{e.date.getDate()}</div>
                    <div className="mt-0.5 text-[10px] font-semibold uppercase text-neutral-500">
                      {new Intl.DateTimeFormat(t.lang === "en" ? "en-GB" : "ka-GE", { month: "short" }).format(e.date)}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{t.lang === "en" && e.titleEn ? e.titleEn : e.title}</div>
                    <div className="text-[12px] text-neutral-500">{e.city}</div>
                  </div>
                  {e.isIntl && <span className="rounded-full bg-[#f06424] px-2.5 py-0.5 text-[10px] font-bold text-white">{t("საერთაშორისო")}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-wider text-neutral-500">{t("ჩემი შედეგები")}</h2>
          {entries.length === 0 ? (
            <div className={`${card} text-sm text-neutral-500`}>{t("შედეგები ჯერ არ არის.")}</div>
          ) : (
            <ul className="space-y-2">
              {entries.map((e) => {
                const comp = e.event.competition;
                return (
                  <li key={e.id} className={`${card} flex items-center gap-3`}>
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[18px] font-bold tabular-nums ${e.result && e.result.placement <= 3 ? "bg-[#c49a5b] text-white" : "bg-[#f6f3f1] text-neutral-700"}`}>
                      {e.result ? e.result.placement : "—"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{t.lang === "en" && comp.nameEn ? comp.nameEn : comp.name}</div>
                      <div className="text-[12px] text-neutral-500">
                        {CATEGORY_LABELS[e.event.ageCategory]} · {DISCIPLINE_LABELS[e.event.discipline]}
                        {e.partnership && <> · {e.partnership.leader.lastName} / {e.partnership.follower.lastName}</>}
                      </div>
                      <div className="text-[11px] text-neutral-400">{comp.city} · {fmtDate(comp.startDate)}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
