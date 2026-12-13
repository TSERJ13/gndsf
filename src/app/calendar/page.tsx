import Link from "next/link";
import { registrationIsOpen } from "@/lib/tournament";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { eventKind } from "@/lib/eventColors";
import { getEventColors } from "@/lib/eventColorsDb";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("კალენდარი") };
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const MONTHS_KA = [
  "იანვარი", "თებერვალი", "მარტი", "აპრილი", "მაისი", "ივნისი",
  "ივლისი", "აგვისტო", "სექტემბერი", "ოქტომბერი", "ნოემბერი", "დეკემბერი"
];
const MONTHS_SHORT_KA = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string; view?: string }>;
}) {
  const t = await getT();
  const en = t.lang === "en";
  const months = en ? MONTHS : MONTHS_KA;
  const shortMonth = (d: Date) => (en ? MONTHS[d.getMonth()].slice(0, 3) : MONTHS_SHORT_KA[d.getMonth()]);
  const fmtMonth = (d: Date) => `${months[d.getMonth()]} ${d.getFullYear()}`;
  const weekdays = en ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'];
  const { f, view = "list" } = await searchParams;
  const filter = f === "intl" ? { isIntl: true } : f === "geo" ? { isIntl: false } : {};

  const colors = await getEventColors();
  const colorOf = (e: { title: string; isIntl: boolean }) => colors[eventKind(e)];

  // Fetch manual calendar events and competitions
  let manualEvents: any[] = [];
  let comps: any[] = [];
  try {
    [manualEvents, comps] = await Promise.all([
      db.calendarEvent.findMany({ where: filter }),
      db.competition.findMany({ include: { _count: { select: { categories: true } } } }),
    ]);
  } catch (err) {
    console.error("CalendarPage DB error:", err);
  }

  // Map competitions to calendar format
  const compEvents = comps.map(c => ({
    id: c.id,
    title: c.name,
    titleEn: c.nameEn,
    city: c.city,
    date: c.startDate,
    isIntl: c.type === "INTERNATIONAL",
    link: `/competitions/${c.id}`,
    regOpen: c._count.categories > 0 && registrationIsOpen(c),
  }));

  const compTitles = new Set(compEvents.map(c => c.title.toLowerCase()));
  const compDates = new Map(compEvents.map(c => [c.date.toISOString().split('T')[0], c.id]));

  // A manual calendar entry for a day that already has a competition in the
  // same city is the same tournament: show the competition only.
  const compDayCity = new Set(compEvents.map(c => `${c.date.toISOString().split('T')[0]}|${(c.city ?? "").trim()}`));
  const manualMapped = manualEvents.filter(e => !compTitles.has(e.title.toLowerCase()) && !compDayCity.has(`${e.date.toISOString().split('T')[0]}|${(e.city ?? "").trim()}`)).map(e => {
    // If no link is provided, try to find a competition on the exact same day
    const dateStr = e.date.toISOString().split('T')[0];
    const matchingCompId = compDates.get(dateStr);
    
    return {
      id: e.id,
      title: e.title,
      titleEn: e.titleEn,
      city: e.city,
      date: e.date,
      isIntl: e.isIntl,
      link: e.link || (matchingCompId ? `/competitions/${matchingCompId}` : `/competitions?q=${encodeURIComponent(e.title)}`),
      regOpen: false,
    };
  });

  // Apply filters to combined list
  let allEvents = [...compEvents, ...manualMapped];
  if (f === "intl") allEvents = allEvents.filter(e => e.isIntl);
  if (f === "geo") allEvents = allEvents.filter(e => !e.isIntl);

  // Sort by date ascending
  allEvents.sort((a, b) => a.date.getTime() - b.date.getTime());

  const upcoming = allEvents.filter((e) => +e.date >= Date.now() - 864e5);

  // Group by month
  const grouped: Record<string, typeof allEvents> = {};
  for (const e of upcoming) {
    const m = fmtMonth(e.date);
    if (!grouped[m]) grouped[m] = [];
    grouped[m].push(e);
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-6 pt-10 pb-24">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-6">
        <h1 className="text-3xl md:text-4xl lg:text-[40px] font-light uppercase text-black tracking-wide">
          {t("შეჯიბრებების კალენდარი")}
        </h1>
        
        {/* View Toggle Checkbox (Matching Rankings Page) */}
        <Link 
          href={`/calendar?f=${f || ''}&view=${view === 'list' ? 'classic' : 'list'}`}
          className="flex items-center gap-3 text-[14px] font-bold text-gray-800 hover:text-black cursor-pointer"
        >
          <div className={`flex h-[18px] w-[18px] items-center justify-center rounded-[3px] border ${view === 'classic' ? 'border-[#c49a5b] bg-[#c49a5b]' : 'border-gray-300 bg-white'}`}>
            {view === 'classic' && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>}
          </div>
          Classic View
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-nowrap overflow-x-auto border-b border-gray-300 mb-10">
        <Link href={`/calendar?view=${view}`} className={`whitespace-nowrap px-3.5 py-2 text-[13px] sm:px-6 sm:text-[15px] cursor-pointer transition-colors ${!f ? 'font-bold text-black border-t-2 border-t-[#c49a5b] border-l border-r border-gray-300 bg-white -mb-px' : 'font-medium text-gray-500 hover:text-black'}`}>
          {t("ყველა")}
        </Link>
        <Link href={`/calendar?f=geo&view=${view}`} className={`whitespace-nowrap px-3.5 py-2 text-[13px] sm:px-6 sm:text-[15px] cursor-pointer transition-colors ${f === 'geo' ? 'font-bold text-black border-t-2 border-t-[#c49a5b] border-l border-r border-gray-300 bg-white -mb-px' : 'font-medium text-gray-500 hover:text-black'}`}>
          {t("საქართველო")}
        </Link>
        <Link href={`/calendar?f=intl&view=${view}`} className={`whitespace-nowrap px-3.5 py-2 text-[13px] sm:px-6 sm:text-[15px] cursor-pointer transition-colors ${f === 'intl' ? 'font-bold text-black border-t-2 border-t-[#c49a5b] border-l border-r border-gray-300 bg-white -mb-px' : 'font-medium text-gray-500 hover:text-black'}`}>
          {t("საერთაშორისო")}
        </Link>
      </div>

      {upcoming.length === 0 && (
        <div className="py-10 text-center text-gray-500">
          {t("კალენდარი ცარიელია.")}
        </div>
      )}

      {/* LIST VIEW */}
      {view === "list" && (
        <div className="flex flex-col gap-8">
          {Object.entries(grouped).map(([month, monthEvents]) => (
            <section key={month}>
              <h2 className="mb-3 text-[15px] font-bold uppercase tracking-wider text-gray-500">{month}</h2>
              <ul className="space-y-2.5">
                {monthEvents.map((e) => {
                  const actualLink = e.link || `/competitions?q=${encodeURIComponent(e.title)}`;
                  const color = colorOf(e);
                  return (
                    <li key={e.id}>
                      <Link
                        href={actualLink}
                        target={actualLink.startsWith('http') ? "_blank" : undefined}
                        className="relative z-[1] flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm transition hover:border-gray-300 active:scale-[0.99] md:gap-5"
                      >
                        <span className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl text-white" style={{ backgroundColor: color }}>
                          <span className="text-[22px] font-black leading-none tabular-nums">{e.date.getDate()}</span>
                          <span className="mt-1 text-[11px] font-bold uppercase">{shortMonth(e.date)}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-[14px] font-bold leading-snug text-black md:text-[16px]">
                            {en && e.titleEn ? e.titleEn : e.title}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] text-gray-500">
                            {e.city && <span>{e.city}</span>}
                            <span className="font-bold" style={{ color }}>{e.isIntl ? t("საერთაშორისო") : t("საქართველო")}</span>
                          </span>
                        </span>
                        <span aria-hidden className="shrink-0 text-[20px] text-gray-300">›</span>
                      </Link>
                      {e.regOpen && (
                        <Link
                          href={`/portal/tournaments/${e.id}`}
                          className="-mt-3 flex items-center justify-between gap-3 rounded-b-2xl border border-t-0 border-[#8B1E0F]/20 bg-[#8B1E0F] px-4 pb-2.5 pt-5 text-[13px] font-semibold text-white transition hover:bg-[#741909]"
                        >
                          <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-green-300" />{t("რეგისტრაცია ღიაა")}</span>
                          <span>{t("რეგისტრაცია →")}</span>
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* CLASSIC (GRID) VIEW */}
      {view === "classic" && (
        <div className="flex flex-col gap-12">
          {/* Legend */}
          <div className="flex flex-wrap gap-4 text-[13px] font-bold">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-sm" style={{ backgroundColor: colors.intl }}></div>
              {t("საერთაშორისო")}
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-sm" style={{ backgroundColor: colors.geo }}></div>
              {t("საქართველო")}
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-sm" style={{ backgroundColor: colors.congress }}></div>
              {t("კონგრესი")}
            </div>
          </div>

          {Object.entries(grouped).map(([month, monthEvents]) => {
            // Generate grid for the month
            const firstEventDate = monthEvents[0].date;
            const year = firstEventDate.getFullYear();
            const monthIdx = firstEventDate.getMonth();
            const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
            const firstDayOfWeek = new Date(year, monthIdx, 1).getDay(); // 0 = Sun
            const startOffset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1; // 0 = Mon
            
            const days = Array.from({ length: 42 }, (_, i) => {
              const dayNum = i - startOffset + 1;
              if (dayNum > 0 && dayNum <= daysInMonth) return dayNum;
              return null;
            });

            // If last row is empty, trim it
            if (days.slice(35).every(d => d === null)) {
              days.splice(35);
            }

            return (
              <div key={month} className="bg-white border border-gray-200">
                <div className="p-4 border-b border-gray-200 bg-gray-50 text-center font-bold text-[20px] text-black">
                  {month}
                </div>
                
                {/* Weekday Headers */}
                <div className="grid grid-cols-7 border-b border-gray-200 bg-white">
                  {weekdays.map(d => (
                    <div key={d} className="p-2 text-center text-[12px] font-bold text-gray-500 border-r border-gray-200 last:border-r-0">
                      {d}
                    </div>
                  ))}
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-7 border-b border-gray-200 last:border-b-0 bg-white">
                  {days.map((dayNum, i) => {
                    const cellEvents = dayNum 
                      ? monthEvents.filter(e => e.date.getDate() === dayNum)
                      : [];

                    return (
                      <div key={i} className={`min-w-0 min-h-[52px] p-1 md:min-h-[120px] md:p-2 border-r border-b border-gray-100 last:border-r-0 ${!dayNum ? 'bg-gray-50' : ''}`}>
                        {dayNum && (
                          <>
                            {/* Phones: the cell is too narrow for a name, so the day itself is coloured */}
                            <div className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[14px] font-bold md:hidden ${cellEvents.length === 0 ? 'text-gray-700' : 'text-white'}`} style={cellEvents.length ? { backgroundColor: colorOf(cellEvents.find(e => e.isIntl) ?? cellEvents[0]) } : undefined}>{dayNum}</div>
                            <div className="mb-2 hidden text-[14px] font-bold text-gray-700 md:block">{dayNum}</div>
                          </>
                        )}
                        <div className="hidden flex-col gap-1.5 md:flex">
                          {cellEvents.map(e => {
                            const actualLink = e.link || `/competitions?q=${encodeURIComponent(e.title)}`;
                            return (
                              <Link 
                                key={e.id}
                                href={actualLink}
                                target={actualLink.startsWith('http') ? "_blank" : undefined}
                                className={`block break-words p-1.5 text-[11px] leading-tight font-bold text-white rounded-sm transition-opacity hover:opacity-80`}
                                style={{ backgroundColor: colorOf(e) }}
                              >
                                {e.title}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Phones: full names under the month grid */}
                <ul className="divide-y divide-gray-100 md:hidden">
                  {monthEvents.map(e => {
                    const actualLink = e.link || `/competitions?q=${encodeURIComponent(e.title)}`;
                    return (
                      <li key={e.id}>
                        <Link href={actualLink} target={actualLink.startsWith('http') ? "_blank" : undefined} className="flex items-start gap-3 p-3 active:bg-gray-50">
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[14px] font-bold text-white`} style={{ backgroundColor: colorOf(e) }}>{e.date.getDate()}</span>
                          <span className="min-w-0">
                            <span className="block break-words text-[14px] font-bold leading-snug text-black">{t.lang === "en" && e.titleEn ? e.titleEn : e.title}</span>
                            {e.city && <span className="block text-[12px] text-gray-500">{e.city}</span>}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
