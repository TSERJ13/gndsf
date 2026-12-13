import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import {
  CATEGORY_LABELS,
  DISCIPLINE_LABELS,
  FORMAT_LABELS,
  fmtDate as fmtDateBase,
} from "@/lib/labels";
import { CompetitionSidebar } from "./CompetitionSidebar";
import { currencySign, registrationIsOpen, yearsLabel } from "@/lib/tournament";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(props: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const params = await props.params;
  const c = await db.competition.findUnique({ where: { id: params.id, isPublished: true } });
  if (!c) return { title: t("შეჯიბრება") };
  return {
    title: `${c.name} — ${t("შედეგები")}`,
    description: `${c.name}, ${c.city} — ${t("ოფიციალური შედეგები ივენთების მიხედვით.")}`,
  };
}

const TYPE_LABELS: Record<string, string> = {
  REGIONAL: "Regional",
  NATIONAL: "National",
  INTERNATIONAL: "International",
};

// e.g. "08/07/2026"
function fmtWDSFDate(d: Date) {
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default async function CompetitionPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ eventId?: string; tab?: string }>;
}) {
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const params = await props.params;
  const searchParams = await props.searchParams;
  const { id } = params;
  const { eventId } = searchParams;
  const tab = searchParams.tab || (eventId ? 'results' : 'competitions');

  const comp = await db.competition.findUnique({
    where: { id },
    include: {
      categories: { orderBy: [{ number: "asc" }, { createdAt: "asc" }], include: { _count: { select: { registrations: true } } } },
      events: {
        orderBy: [{ ageCategory: "asc" }, { discipline: "asc" }, { format: "asc" }],
        include: {
          entries: {
            include: {
              athlete: true,
              partnership: { include: { leader: true, follower: true } },
              club: true,
              result: {
                include: { points: true }
              },
            },
          },
        },
      },
    },
  });
  if (!comp) notFound();

  // Display all events scheduled for this competition
  const displayEvents = comp.events;

  const totalSolos = comp.events.reduce((acc, ev) => acc + (ev.format === 'SOLO' ? ev.entries.length : 0), 0);
  const totalCouples = comp.events.reduce((acc, ev) => acc + (ev.format === 'COUPLE' ? ev.entries.length : 0), 0);

  const regOpen = comp.categories.length > 0 && registrationIsOpen(comp);
  const compYear = comp.startDate.getUTCFullYear();
  const activeEvent = eventId ? displayEvents.find(ev => ev.id === eventId) : null;

  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-6 pt-10 pb-24">
      
      <div className="flex flex-col md:flex-row gap-8 items-start mt-6">
        
        {/* Left Sidebar Menu */}
        <CompetitionSidebar 
          events={displayEvents}
          activeEventId={eventId || null}
          competitionId={id}
          isInformationActive={!eventId && tab === 'information'}
          isCategoriesActive={!eventId && tab === 'competitions' && comp.categories.length > 0}
          categoriesCount={comp.categories.length}
          regOpen={regOpen}
        />

        {/* Main Content Area */}
        <div className="flex-1 w-full min-w-0">
          <h1 className="text-[28px] md:text-[34px] font-light uppercase text-gray-800 mb-10 leading-snug">
            {comp.city} - GEORGIA FROM {fmtWDSFDate(comp.startDate)}
            {comp.endDate && comp.endDate.getTime() !== comp.startDate.getTime() && ` TO ${fmtWDSFDate(comp.endDate)}`}
          </h1>

          {regOpen && (
            <div className="mb-8 flex flex-col gap-4 rounded-2xl bg-gradient-to-br from-[#8B1E0F] to-[#4a0f07] p-5 text-white shadow-md sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-green-200"><span className="h-2 w-2 rounded-full bg-green-300" />{t("რეგისტრაცია ღიაა")}</div>
                <div className="mt-1 text-[18px] font-bold leading-snug">{comp.name}</div>
                <div className="mt-0.5 text-[13px] text-white/75">
                  {comp.categories.length} {t("კატეგორია")}
                  {comp.registrationDeadline ? ` · ${t("ვადა:")} ${fmtDate(comp.registrationDeadline)}` : ""}
                  {" · "}{t("რეგისტრაციას აკეთებს კლუბი")}
                </div>
              </div>
              <Link href={`/portal/tournaments/${comp.id}`} className="inline-flex shrink-0 items-center justify-center rounded-xl bg-white px-5 py-3 text-[15px] font-bold text-[#8B1E0F] shadow-sm transition hover:scale-[1.02]">
                {t("რეგისტრაცია →")}
              </Link>
            </div>
          )}

          {/* Top Tabs */}
          {!activeEvent && (
            <div className="flex border-b border-gray-300 mb-8">
              <Link href={`/competitions/${id}?tab=information`} className={`px-6 py-2.5 text-[15px] transition-colors cursor-pointer ${tab === 'information' ? 'font-bold text-black border-t-2 border-t-gray-300 border-l border-r border-gray-300 bg-white -mb-px' : 'font-medium text-gray-500 hover:text-black'}`}>
                {t("ინფორმაცია")}
              </Link>
              <Link href={`/competitions/${id}?tab=competitions`} className={`px-6 py-2.5 text-[15px] transition-colors cursor-pointer ${tab === 'competitions' ? 'font-bold text-black border-t-2 border-t-gray-300 border-l border-r border-gray-300 bg-white -mb-px' : 'font-medium text-gray-500 hover:text-black'}`}>
                {t("კატეგორიები")}
              </Link>
              {regOpen && (
                <Link href={`/portal/tournaments/${id}`} className="ml-auto hidden self-center rounded-lg bg-[#1f7a3a] px-4 py-2 sm:inline-block text-[14px] font-bold text-white hover:opacity-90">
                  {t("რეგისტრაცია →")}
                </Link>
              )}
            </div>
          )}

          {/* Contact and Information Tab */}
          {!activeEvent && tab === 'information' && (
            <section className="mb-16">
              <div className="text-[14px] text-black space-y-4 max-w-3xl">
                <p>
                  <strong>{t("ტურნირის სახელი:")}</strong> {comp.name} {comp.nameEn ? `(${comp.nameEn})` : ''}<br/>
                  <strong>{t("თარიღი:")}</strong> {fmtDate(comp.startDate)}{comp.endDate ? ` - ${fmtDate(comp.endDate)}` : ''}<br/>
                  <strong>{t("ადგილმდებარეობა:")}</strong> {comp.city}{comp.venue ? `, ${comp.venue}` : ''}<br/>
                  <strong>{t("ტიპი:")}</strong> {t(TYPE_LABELS[comp.type])}<br/>
                  <strong>{t("ორგანიზატორი:")}</strong>{" "}{t("საქართველოს სპორტცეკვების ეროვნული ფედერაცია (სსცეფ)")}
                </p>
                <p className="mt-6 text-black">
                  {t("ჯამში მონაწილეობს")}{" "}<strong>{totalSolos}{" "}{t("სოლო სპორტსმენი")}</strong>{" "}{t("და")}{" "}<strong>{totalCouples}{" "}{t("წყვილი")}</strong>.
                </p>
              </div>
            </section>
          )}

          {/* Competitions Tab (List of Events) */}
          {!activeEvent && tab === 'competitions' && (
            <section className="mb-16">
              <p className="text-[14px] text-black mb-6">
                {t("ჯამში მონაწილეობს")}{" "}<strong>{totalSolos}{" "}{t("სოლო სპორტსმენი")}</strong>{" "}{t("და")}{" "}<strong>{totalCouples}{" "}{t("წყვილი")}</strong>.
              </p>
              
              <h2 className="text-[20px] font-bold text-black mb-4">
                {comp.startDate.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </h2>
              
              <div className="flex flex-col gap-[2px]">
                {displayEvents.map(ev => {
                  const hasResults = ev.entries.some(e => e.result);
                  const isUpcoming = comp.startDate > new Date();
                  const statusText = hasResults 
                    ? t("დადასტურებული შედეგები") 
                    : t("მოლოდინშია");

                  return (
                    <Link key={ev.id} href={`/competitions/${id}?eventId=${ev.id}`} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-gray-200 border-b-0 last:border-b hover:bg-gray-50 transition-colors">
                      <span className="font-medium text-black text-[14px] uppercase mb-2 sm:mb-0">
                        {CATEGORY_LABELS[ev.ageCategory]} {DISCIPLINE_LABELS[ev.discipline]} {t(FORMAT_LABELS[ev.format])}
                      </span>
                      <span className={`text-[12px] font-bold ${hasResults ? 'text-[#c8923a]' : 'text-gray-400'}`}>
                        {statusText}
                      </span>
                    </Link>
                  );
                })}
                
                {displayEvents.length === 0 && comp.categories.length > 0 && (
                  <div className="overflow-hidden border border-gray-200">
                    {comp.categories.map((c, i) => (
                      <div key={c.id}>
                        {(i === 0 || comp.categories[i - 1].group !== c.group) && (
                          <div className="bg-[#eef3fb] px-4 py-2 text-[13px] font-bold text-black">{c.group}</div>
                        )}
                        <div className="flex items-center gap-3 border-t border-gray-100 px-4 py-2.5 text-[14px]">
                          <span className="w-7 shrink-0 text-right tabular-nums text-gray-400">{c.number}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium text-black">{c.name}</span>
                            <span className="block text-[12px] text-gray-500">{[yearsLabel(c.minAge, c.maxAge, compYear), c.dances].filter(Boolean).join(" · ")}</span>
                          </span>
                          {c._count.registrations > 0 && <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[12px] font-semibold text-gray-700">{c._count.registrations}</span>}
                          {c.fee != null && <span className="w-14 shrink-0 text-right font-semibold tabular-nums">{c.fee}{currencySign(comp.currency)}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {displayEvents.length === 0 && comp.categories.length === 0 && (
                  <p className="text-[15px] text-gray-500 py-6 border border-gray-200 p-4">
                    {t("ღონისძიებები არ არის დაგეგმილი.")}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Active Event Results View */}
          {activeEvent && (
            <section className="mb-16">
              <h3 className="text-[18px] font-bold text-black mb-6 pb-2 border-b border-gray-200 uppercase">
                {CATEGORY_LABELS[activeEvent.ageCategory]} · {DISCIPLINE_LABELS[activeEvent.discipline]} · {t(FORMAT_LABELS[activeEvent.format])}
              </h3>
              
              {(() => {
                const rows = activeEvent.entries
                  .filter((e) => e.result)
                  .sort((a, b) => a.result!.placement - b.result!.placement);
                  
                return (
                  <div className="overflow-x-auto border border-gray-200">
                    <table className="w-full text-left text-[14px]">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="px-4 py-3 font-bold text-black w-12 text-center"></th>
                          <th className="px-4 py-3 font-bold text-black">{activeEvent.format === "COUPLE" ? t("წყვილი") : t("სპორტსმენი")}</th>
                          <th className="px-4 py-3 font-bold text-black">{t("კლუბი")}</th>
                          <th className="px-4 py-3 font-bold text-black text-center">{t("სტარტ #")}</th>
                          <th className="px-4 py-3 font-bold text-black text-center">Base</th>
                          <th className="px-4 py-3 font-bold text-black text-center">Points</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 bg-white">
                        {rows.map((e, i) => {
                          const earnedPoints = e.result!.points[0]?.points || 0;
                          return (
                          <tr key={e.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-4 py-4 text-[#c8923a] text-center font-medium">
                              {e.result!.placement}.
                            </td>
                            <td className="px-4 py-4 font-bold">
                              {activeEvent.format === "COUPLE" && e.partnership ? (
                                <Link href={`/couples/${e.partnershipId}`} className="text-[#c8923a] hover:underline transition-colors">
                                  {e.partnership.leader.lastName} & {e.partnership.follower.lastName}
                                </Link>
                              ) : e.athlete ? (
                                <Link href={`/athletes/${e.athleteId}`} className="text-[#c8923a] hover:underline transition-colors">
                                  {e.athlete.firstName} {e.athlete.lastName}
                                </Link>
                              ) : null}
                            </td>
                            <td className="px-4 py-4 text-gray-600">
                              {e.club?.name || "Georgia"}
                            </td>
                            <td className="px-4 py-4 text-gray-800 text-center">
                              {e.startNumber || "—"}
                            </td>
                            <td className="px-4 py-4 text-gray-800 text-center">
                              {comp.pointsCoefficient.toFixed(1)}
                            </td>
                            <td className="px-4 py-4 font-bold text-black text-center">
                              {earnedPoints}
                            </td>
                          </tr>
                        )})}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </section>
          )}

        </div>
      </div>
    </div>
  );
}
