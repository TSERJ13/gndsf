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
import { AGE_BUCKETS, ageBucket, currencySign, entryName, registrationIsOpen, yearsLabel } from "@/lib/tournament";
import { auth } from "@/auth";
import { RESULT_ADMINS } from "@/lib/rbac";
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
  REGIONAL: "რეგიონული",
  NATIONAL: "ეროვნული",
  INTERNATIONAL: "საერთაშორისო",
};

// e.g. "08/07/2026"
function fmtWDSFDate(d: Date) {
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default async function CompetitionPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ eventId?: string; tab?: string; cat?: string }>;
}) {
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const params = await props.params;
  const searchParams = await props.searchParams;
  const { id } = params;
  const { eventId } = searchParams;
  const tabParam = searchParams.tab;

  const comp = await db.competition.findUnique({
    where: { id },
    include: {
      categories: {
        orderBy: [{ number: "asc" }, { createdAt: "asc" }],
        include: {
          _count: { select: { registrations: true } },
          registrations: {
            where: { place: { not: null } },
            orderBy: [{ place: "asc" }, { startNumber: "asc" }],
            include: { athlete: true, partner: true, club: true },
          },
        },
      },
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

  const FORMAT_EN: Record<string, string> = { SOLO: "Solo", COUPLE: "Couple", DUO: "Duo", PROAM: "Pro-Am" };
  // Entry fees are shown only to signed-in clubs (and federation staff).
  const viewer = (await auth())?.user as { role?: string } | undefined;
  const showFees = !!viewer?.role && (viewer.role === "CLUB_MANAGER" || (RESULT_ADMINS as string[]).includes(viewer.role));
  const published = comp.categories.filter((c) => c.resultsPublished && c.registrations.length > 0);
  const tab = tabParam || (eventId ? 'results' : published.length > 0 && comp.events.length === 0 ? 'standings' : 'competitions');
  const regOpen = comp.categories.length > 0 && registrationIsOpen(comp);
  const compName = t.lang === "en" && comp.nameEn ? comp.nameEn : comp.name;
  const fmtDeadline = (d: Date) => new Intl.DateTimeFormat(t.lang === "en" ? "en-GB" : "ka-GE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tbilisi" }).format(d);
  const fmtDayShort = (d: Date) => new Intl.DateTimeFormat(t.lang === "en" ? "en-GB" : "ka-GE", { day: "numeric", month: "long", timeZone: "UTC" }).format(d);
  const daysLeft = comp.registrationDeadline ? Math.floor((comp.registrationDeadline.getTime() - Date.now()) / 86400000) : null;
  const regTotal = comp.categories.reduce((n, c) => n + c._count.registrations, 0);
  // The side menu is the results navigation and stays in English (as on WDSF pages).
  const ageGroups = AGE_BUCKETS.map((b) => ({ key: b.key, label: b.en, items: comp.categories.filter((c) => ageBucket(c) === b.key).map((c) => ({ id: c.id, name: c.name, group: c.group })) })).filter((b) => b.items.length > 0);
  const oneCat = comp.categories.find((c) => c.id === searchParams.cat) ?? null;
  const ageKey = oneCat ? ageBucket(oneCat) : null;
  const shownCats = oneCat ? [oneCat] : comp.categories;
  const catGroups = [...new Set(shownCats.map((c) => c.group))].map((group) => ({ group, items: shownCats.filter((c) => c.group === group) }));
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
          hasResults={published.length > 0}
          isResultsActive={!eventId && tab === 'standings'}
          isCategoriesActive={!eventId && tab === "competitions" && comp.categories.length > 0 && !oneCat}
          categoriesCount={comp.categories.length}
          ageGroups={ageGroups}
          activeCat={!eventId && tab === 'competitions' ? oneCat?.id ?? null : null}
        />

        {/* Main Content Area */}
        <div className="flex-1 w-full min-w-0">
          <h1 className="text-[28px] md:text-[34px] font-light uppercase text-gray-800 mb-10 leading-snug">
            {t(comp.city)} - GEORGIA FROM {fmtWDSFDate(comp.startDate)}
            {comp.endDate && comp.endDate.getTime() !== comp.startDate.getTime() && ` TO ${fmtWDSFDate(comp.endDate)}`}
          </h1>

          {regOpen && (
            <div className="mb-8 flex flex-col gap-4 rounded-2xl bg-gradient-to-br from-[#8B1E0F] to-[#4a0f07] p-5 text-white shadow-md sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-green-200"><span className="h-2 w-2 rounded-full bg-green-300" />{t("რეგისტრაცია ღიაა")}</div>
                <div className="mt-1 text-[18px] font-bold leading-snug">{compName}</div>
                <div className="mt-2 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-white/10 px-3 py-1.5 text-[13px]">
                  <span className="text-white/70">{t("რეგისტრაციის ბოლო ვადა:")}</span>
                  <b>{comp.registrationDeadline ? fmtDeadline(comp.registrationDeadline) : t("დაზუსტდება")}</b>
                  {daysLeft != null && daysLeft >= 0 && <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">{daysLeft === 0 ? t("დღეს") : `${daysLeft} ${t("დღე დარჩა")}`}</span>}
                </div>
                <div className="mt-1.5 text-[12.5px] text-white/70">
                  {comp.categories.length} {t("კატეგორია")}{" · "}{t("რეგისტრაციას აკეთებს კლუბი")}
                </div>
              </div>
              <Link href={`/portal/tournaments/${comp.id}`} className="inline-flex shrink-0 items-center justify-center rounded-xl bg-white px-5 py-3 text-[15px] font-bold text-[#8B1E0F] shadow-sm transition hover:scale-[1.02]">
                {t("რეგისტრაცია →")}
              </Link>
            </div>
          )}

          {/* Top Tabs */}
          {!activeEvent && (
            <div className="flex overflow-x-auto border-b border-gray-300 mb-8">
              <Link href={`/competitions/${id}?tab=information`} className={`shrink-0 whitespace-nowrap px-4 py-2.5 text-[15px] transition-colors cursor-pointer md:px-6 ${tab === 'information' ? 'font-bold text-black border-t-2 border-t-gray-300 border-l border-r border-gray-300 bg-white -mb-px' : 'font-medium text-gray-500 hover:text-black'}`}>
                {t("ინფორმაცია")}
              </Link>
              <Link href={`/competitions/${id}?tab=competitions`} className={`shrink-0 whitespace-nowrap px-4 py-2.5 text-[15px] transition-colors cursor-pointer md:px-6 ${tab === 'competitions' ? 'font-bold text-black border-t-2 border-t-gray-300 border-l border-r border-gray-300 bg-white -mb-px' : 'font-medium text-gray-500 hover:text-black'}`}>
                {t("კატეგორიები")}
              </Link>
              {published.length > 0 && (
                <Link href={`/competitions/${id}?tab=standings`} className={`shrink-0 whitespace-nowrap px-4 py-2.5 text-[15px] transition-colors cursor-pointer md:px-6 ${tab === 'standings' ? 'font-bold text-black border-t-2 border-t-gray-300 border-l border-r border-gray-300 bg-white -mb-px' : 'font-medium text-gray-500 hover:text-black'}`}>
                  {t("შედეგები")}
                </Link>
              )}
            </div>
          )}

          {/* Tournament results per category (published ones only) */}
          {!activeEvent && tab === 'standings' && (
            <section className="mb-16 space-y-6">
              {published.map((c) => (
                <div key={c.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-[#f7f3f1] px-4 py-3">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold text-black">{c.number}. {c.name}</h3>
                      <div className="text-[12px] text-gray-500">{c.group} · {yearsLabel(c.minAge, c.maxAge, compYear, t.lang)}</div>
                    </div>
                    <span className="shrink-0 text-[12px] font-semibold text-gray-500">{c.registrations.length}</span>
                  </div>
                  <ol className="divide-y divide-gray-100">
                    {c.registrations.map((r) => {
                      const medal = r.place === 1 ? "bg-[#d4a017] text-white" : r.place === 2 ? "bg-[#a7a9ac] text-white" : r.place === 3 ? "bg-[#b0703c] text-white" : "bg-gray-100 text-gray-700";
                      return (
                        <li key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                          <span className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-1.5 text-[13px] font-bold tabular-nums ${medal}`}>
                            {r.placeTo ? `${r.place}-${r.placeTo}` : r.place}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-semibold leading-snug text-black">{entryName(r)}</span>
                            <span className="block text-[12px] text-gray-500">{r.club?.name ?? r.guestClub ?? ""}</span>
                          </span>
                          {r.startNumber ? <span className="shrink-0 text-[12px] tabular-nums text-gray-400">#{r.startNumber}</span> : null}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </section>
          )}

          {/* Contact and Information Tab */}
          {!activeEvent && tab === 'information' && (
            <section className="mb-16">
              <div className="text-[14px] text-black space-y-4 max-w-3xl">
                <p>
                  <strong>{t("ტურნირის სახელი:")}</strong> {compName}<br/>
                  <strong>{t("თარიღი:")}</strong> {fmtDate(comp.startDate)}{comp.endDate ? ` - ${fmtDate(comp.endDate)}` : ''}<br/>
                  <strong>{t("ადგილმდებარეობა:")}</strong> {t(comp.city)}{comp.venue ? `, ${comp.venue}` : ''}<br/>
                  <strong>{t("ტიპი:")}</strong> {t(TYPE_LABELS[comp.type])}<br/>
                  {comp.categories.length > 0 && <><strong>{t("რეგისტრაციის ბოლო ვადა:")}</strong> {comp.registrationDeadline ? fmtDeadline(comp.registrationDeadline) : t("დაზუსტდება")}<br/></>}
                  <strong>{t("ორგანიზატორი:")}</strong>{" "}{t("საქართველოს სპორტცეკვების ეროვნული ფედერაცია (სსცეფ)")}
                  {(t.lang === "en" && comp.supportersEn ? comp.supportersEn : comp.supporters) && (
                    <><br /><strong>{t("მხარდამჭერი:")}</strong> {t.lang === "en" && comp.supportersEn ? comp.supportersEn : comp.supporters}</>
                  )}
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
              {(displayEvents.length > 0 || comp.categories.length === 0) && (
                <>
                  <p className="text-[14px] text-black mb-6">
                    {t("ჯამში მონაწილეობს")}{" "}<strong>{totalSolos}{" "}{t("სოლო სპორტსმენი")}</strong>{" "}{t("და")}{" "}<strong>{totalCouples}{" "}{t("წყვილი")}</strong>.
                  </p>
                  <h2 className="text-[20px] font-bold text-black mb-4">
                    {comp.startDate.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </h2>
                </>
              )}
              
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
                  <div className="space-y-6">
                    <div className={`flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-gray-600 ${oneCat ? "hidden" : ""}`}>
                      <span><b className="text-black">{comp.categories.length}</b> {t("კატეგორია")}</span>
                      <span><b className="text-black">{regTotal}</b> {t("რეგისტრაცია")}</span>
                      <span>{t("დაბადების წლები")} {compYear} {t("წლის მიხედვით (WDSF)")}</span>
                    </div>
                    {!oneCat && (<>
                    {catGroups.map(({ group, items }) => (
                      <details key={group} open={!!oneCat} className="group overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-[#f7f3f1] px-4 py-3 [&::-webkit-details-marker]:hidden">
                          <h3 className="text-[14px] font-bold uppercase tracking-wide text-[#7a1620]">{group}</h3>
                          <span className="flex shrink-0 items-center gap-2 text-[12px] font-semibold text-gray-500">
                            {items.length}
                            <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" /></svg>
                          </span>
                        </summary>
                        <ul className="divide-y divide-gray-100">
                          {items.map((c) => (
                            <li key={c.id} className="flex items-start gap-3 px-4 py-3">
                              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-[12px] font-bold tabular-nums text-gray-600">{c.number}</span>
                              <div className="min-w-0 flex-1">
                                <div className="text-[15px] font-semibold leading-snug text-black">{c.name}</div>
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-md bg-[#7a1620]/[0.08] px-2 py-0.5 text-[12px] font-semibold text-[#7a1620]">{yearsLabel(c.minAge, c.maxAge, compYear, t.lang)}</span>
                                  <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[12px] font-semibold text-neutral-700">{FORMAT_EN[c.format]}</span>
                                  {c.dances.split(/\s+/).filter(Boolean).map((d, j) => (
                                    <span key={j} className="rounded border border-gray-200 px-1.5 py-px text-[11px] font-semibold text-gray-600">{d}</span>
                                  ))}
                                  {(c.day || c.startTime) && <span className="text-[12px] text-gray-500">{c.day ? fmtDayShort(c.day) : ""}{c.startTime ? ` ${c.startTime}` : ""}</span>}
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                {showFees && c.fee != null && <div className="text-[16px] font-bold tabular-nums text-black">{c.fee}{currencySign(comp.currency)}</div>}
                                {c._count.registrations > 0 && <div className="text-[11px] text-gray-500">{c._count.registrations} {t("რეგ.")}</div>}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ))}
                    </>)}
                    {oneCat && (() => {
                      const c = oneCat;
                      const has = c.resultsPublished && c.registrations.length > 0;
                      return (
                        <div className="space-y-4">
                          <Link href={`/competitions/${id}?tab=competitions`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-gray-500 hover:text-[#8b1520]">← All categories</Link>
                          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                            <div className="bg-gradient-to-br from-[#8b1520] to-[#5e0e16] px-5 py-4 text-white">
                              <div className="text-[11px] font-bold uppercase tracking-[0.15em] text-white/60">{ageKey ? AGE_BUCKETS.find((b) => b.key === ageKey)!.en : ""}{ageKey ? " · " : ""}#{c.number}</div>
                              <h2 className="mt-1 text-[22px] font-bold leading-tight">{c.name}</h2>
                              <div className="mt-0.5 text-[13px] text-white/75">{c.group}</div>
                              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                <span className="rounded-md bg-white/15 px-2 py-0.5 text-[12px] font-semibold">{yearsLabel(c.minAge, c.maxAge, compYear, t.lang)}</span>
                                <span className="rounded-md bg-white/15 px-2 py-0.5 text-[12px] font-semibold">{FORMAT_EN[c.format]}</span>
                                {c.dances.split(/\s+/).filter(Boolean).map((d, j) => (
                                  <span key={j} className="rounded border border-white/25 px-1.5 py-px text-[11px] font-semibold">{d}</span>
                                ))}
                                {(c.day || c.startTime) && <span className="text-[12px] text-white/75">{c.day ? fmtDayShort(c.day) : ""}{c.startTime ? ` ${c.startTime}` : ""}</span>}
                                <span className="ml-auto text-[12px] text-white/75">{c._count.registrations} {t("რეგ.")}</span>
                              </div>
                            </div>
                            <div className="border-b border-gray-200 bg-[#f7f3f1] px-5 py-2.5 text-[12px] font-bold uppercase tracking-wider text-[#8b1520]">Results</div>
                            {has ? (
                              <ol className="divide-y divide-gray-100">
                                {c.registrations.map((r) => {
                                  const medal = r.place === 1 ? "bg-[#d4a017] text-white" : r.place === 2 ? "bg-[#a7a9ac] text-white" : r.place === 3 ? "bg-[#b0703c] text-white" : "bg-gray-100 text-gray-700";
                                  return (
                                    <li key={r.id} className="flex items-center gap-3 px-5 py-2.5">
                                      <span className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-1.5 text-[13px] font-bold tabular-nums ${medal}`}>{r.placeTo ? `${r.place}-${r.placeTo}` : r.place}</span>
                                      <span className="min-w-0 flex-1">
                                        <span className="block text-[15px] font-semibold leading-snug text-black">{entryName(r)}</span>
                                        <span className="block text-[12px] text-gray-500">{r.club?.name ?? r.guestClub ?? ""}</span>
                                      </span>
                                      {r.startNumber ? <span className="shrink-0 text-[12px] tabular-nums text-gray-400">#{r.startNumber}</span> : null}
                                    </li>
                                  );
                                })}
                              </ol>
                            ) : (
                              <div className="px-5 py-10 text-center">
                                <div className="text-[15px] font-semibold text-gray-700">{t("შედეგები ჯერ არ გამოქვეყნებულა")}</div>
                                <div className="mt-1 text-[13px] text-gray-500">{t("შედეგები გამოჩნდება ტურნირის შემდეგ.")}</div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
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
                                  {e.partnership.leader.firstName} {e.partnership.leader.lastName} & {e.partnership.follower.firstName} {e.partnership.follower.lastName}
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
