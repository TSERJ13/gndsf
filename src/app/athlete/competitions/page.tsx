import Link from "next/link";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { CATEGORY_LABELS, DISCIPLINE_LABELS, fmtDate as fmtDateBase } from "@/lib/labels";
import { loadMe, loadUpcoming, daysUntil } from "@/lib/athleteApp";
import { Band, DateChip, SectionTitle, card } from "../Hero";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("შეჯიბრებები") };
}

export default async function AthleteCompetitions({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const history = (await searchParams).tab === "history";
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const { athlete } = await loadMe();
  const [entries, upcoming] = await Promise.all([
    !history ? Promise.resolve([]) : db.entry.findMany({
      where: { OR: [{ athleteId: athlete.id }, { partnership: { OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } }] },
      include: { event: { include: { competition: true } }, partnership: { include: { leader: true, follower: true } }, result: true },
      orderBy: { event: { competition: { startDate: "desc" } } },
    }),
    history ? Promise.resolve({ competitions: [], federation: [] }) : loadUpcoming(),
  ]);
  const title = (e: { title: string; titleEn: string | null }) => (t.lang === "en" && e.titleEn ? e.titleEn : e.title);
  const when = (n: number) => (n <= 0 ? t("დღეს") : n === 1 ? t("ხვალ") : t.lang === "en" ? `in ${n} days` : `${n} ${t("დღეში")}`);

  return (
    <div>
      <Band title={t("შეჯიბრებები")}>
        <nav className="mt-4 grid grid-cols-2 rounded-full bg-white/12 p-1 text-center text-[14px] font-bold" aria-label={t("შეჯიბრებები")}>
          {[
            { href: "/athlete/competitions", label: t("ტურნირები"), on: !history },
            { href: "/athlete/competitions?tab=history", label: t("ჩემი ისტორია"), on: history },
          ].map((x) => (
            <Link key={x.href} href={x.href} replace scroll={false} aria-current={x.on ? "page" : undefined} className={`rounded-full py-2 transition-colors ${x.on ? "bg-white text-[#8B1E0F] shadow-sm" : "text-white/80"}`}>
              {x.label}
            </Link>
          ))}
        </nav>
      </Band>
      <div className="mx-auto max-w-lg space-y-5 px-4 pt-4">
        {!history && (<>
        <section>
          <SectionTitle>{t("უახლოესი შეჯიბრებები")}</SectionTitle>
          {upcoming.competitions.length === 0 ? (
            <div className={`${card} text-sm text-neutral-500`}>{t("უახლოეს დროს შეჯიბრება არ არის.")}</div>
          ) : (
            <ul className="space-y-2">
              {upcoming.competitions.map((e) => (
                <li key={e.id} className={`${card} flex items-center gap-3`}>
                  <DateChip date={e.date} lang={t.lang} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold leading-snug">{title(e)}</div>
                    <div className="text-[12px] text-neutral-500">{e.city} · {when(daysUntil(e.date))}</div>
                  </div>
                  {e.isIntl && <span className="rounded-full bg-[#f06424] px-2.5 py-0.5 text-[10px] font-bold text-white">{t("საერთაშორისო")}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {upcoming.federation.length > 0 && (
          <section>
            <SectionTitle>{t("ფედერაციის ღონისძიებები")}</SectionTitle>
            <ul className="space-y-2">
              {upcoming.federation.map((e) => (
                <li key={e.id} className={`${card} flex items-center gap-3 border-l-4 border-l-[#c49a5b]`}>
                  <DateChip date={e.date} lang={t.lang} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold leading-snug">{title(e)}</div>
                    <div className="text-[12px] text-neutral-500">{e.city} · {fmtDate(e.date)}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        </>)}

        {history && (
        <section>
          <SectionTitle>{t("ჩემი შედეგები")}</SectionTitle>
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
        )}
      </div>
    </div>
  );
}
