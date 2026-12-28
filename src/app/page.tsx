import { eventKind } from "@/lib/eventColors";
import { STUDIO_APPLY_LINKS } from "@/lib/flags";
import { getEventColors } from "@/lib/eventColorsDb";
import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/labels";
import NewsCarousel from "./NewsCarousel";
import { firstVideoId } from "@/components/NewsBody";
import CongressBanner from "./CongressBanner";
import GeorgiaCupBanner from "./GeorgiaCupBanner";
import { GC_END } from "@/lib/live";
import BannerRotator from "./BannerRotator";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const KA_MONTHS_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export default async function Home() {
  const t = await getT();
  let news: any[] = [];
  let events: any[] = [];
  const colors = await getEventColors();

  try {
    [news, events] = await Promise.all([
      db.news.findMany({
        where: { publishedAt: { not: null } },
        orderBy: { publishedAt: "desc" },
        take: 8,
      }),
      (async () => {
        // Calendar entries + competitions, the same way /calendar merges them
        // (an entry on the same day and in the same city as a competition is that competition).
        const since = new Date(Date.now() - 864e5);
        const [manual, comps] = await Promise.all([
          db.calendarEvent.findMany({ where: { date: { gte: since } }, orderBy: { date: "asc" } }),
          db.competition.findMany({ where: { startDate: { gte: since } }, orderBy: { startDate: "asc" } }),
        ]);
        const fromComps = comps.map((c) => ({ id: c.id, title: c.name, titleEn: c.nameEn, city: c.city, date: c.startDate, isIntl: c.type === "INTERNATIONAL", link: `/competitions/${c.id}` }));
        const key = (d: Date, city: string | null) => `${d.toISOString().slice(0, 10)}|${(city ?? "").trim()}`;
        const taken = new Set(fromComps.map((c) => key(c.date, c.city)));
        const titles = new Set(fromComps.map((c) => c.title.toLowerCase()));
        return [...fromComps, ...manual.filter((e) => !taken.has(key(e.date, e.city)) && !titles.has(e.title.toLowerCase()))]
          .sort((x, y) => x.date.getTime() - y.date.getTime())
          .slice(0, 5);
      })(),
    ]);
  } catch (err) {
    console.error("Failed to load news/events for home page:", err);
  }

  return (
    <div className="bg-white">
      {/* ══ CONGRESS BANNER ══ */}
      <div className="mx-auto max-w-[1400px] px-6 pt-5 md:pt-6">
        <BannerRotator>
          {new Date() < GC_END && <GeorgiaCupBanner />}
          <CongressBanner />
        </BannerRotator>
      </div>

      {/* ══ LATEST NEWS ══ */}
      <section className="mx-auto max-w-[1400px] px-6 pt-10 lg:pt-14 pb-16">
        <h1 className="heading-display text-center text-4xl lg:text-5xl mb-14 motion-fade-up">
          {t("ბოლო სიახლეები")}
        </h1>

        <NewsCarousel
          items={news.map((n) => ({
            id: n.id,
            slug: n.slug,
            title: t.lang === "en" && n.titleEn ? n.titleEn : n.title,
            excerpt: t.lang === "en" ? null : n.excerpt,
            coverUrl: n.coverUrl,
            hasVideo: !!firstVideoId(n.body) || !!(n.bodyEn && firstVideoId(n.bodyEn)),
            date: n.publishedAt
              ? `${String(n.publishedAt.getDate()).padStart(2, "0")}/${String(n.publishedAt.getMonth() + 1).padStart(2, "0")}/${n.publishedAt.getFullYear()}`
              : "",
          }))}
        />
      </section>

      {/* ══ UPCOMING EVENTS ══ */}
      <section className="bg-gray-50/50 py-16 lg:py-24 border-t border-gray-100">
        <div className="mx-auto max-w-[1400px] px-6">
          <h2 className="heading-display text-center text-4xl lg:text-5xl mb-14 motion-fade-up">
            {t("მომავალი ღონისძიებები")}
          </h2>

          <div className="grid gap-y-3 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-5">
            {events.map((e, idx) => (
              <div key={e.id} className={`flex items-center gap-4 lg:gap-5 motion-fade-up motion-delay-${(idx % 3) + 1}`}>
                {/* Stacked Date */}
                <div className="flex w-11 shrink-0 flex-col items-center justify-center">
                  <span className="tnum text-[26px] font-extrabold leading-none text-black">
                    {e.date.getDate()}
                  </span>
                  <span className="mt-1 text-[11px] font-bold uppercase tracking-widest text-[#555]">
                    {KA_MONTHS_SHORT[e.date.getMonth()]}
                  </span>
                </div>

                {/* Event Pill */}
                <a
                  href={e.link ?? "/calendar"}
                  className="group relative flex min-h-[56px] flex-1 items-center justify-between gap-3 overflow-hidden rounded-full py-2 pl-6 pr-12 text-white shadow-sm transition-all hover:scale-[1.01] hover:shadow-md"
                  style={{ backgroundColor: colors[eventKind(e)] }}
                >
                  <span className="text-[12.5px] font-semibold leading-snug tracking-wide md:text-[14px]">
                    {t.lang === "en" && e.titleEn ? e.titleEn : e.title} {e.city && `- ${t(e.city)}`}
                  </span>

                  {eventKind(e) !== "congress" && (
                    <span className="hidden h-8 shrink-0 items-center justify-center rounded-full bg-white px-5 shadow-sm md:flex">
                      <span className="text-[10px] font-black uppercase tracking-wider text-black">
                        STANDARD, LATIN
                      </span>
                    </span>
                  )}

                  <span className="absolute right-4 top-1/2 -translate-y-1/2 opacity-70 transition-transform group-hover:translate-x-1 group-hover:opacity-100">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </span>
                </a>
              </div>
            ))}
            {events.length === 0 && (
              <p className="col-span-full text-center text-sm font-medium text-gray-400">
                {t("მომავალი ღონისძიებები ჯერ არ არის გამოცხადებული.")}
              </p>
            )}
          </div>

          <div className="mt-14 flex justify-center motion-fade-up motion-delay-3">
            <Link
              href="/calendar"
              className="rounded-full border-2 border-black bg-transparent px-10 py-3.5 text-[14px] font-bold uppercase tracking-widest text-black transition-all hover:bg-black hover:text-white"
            >
              {t("სრული კალენდარი")}
            </Link>
          </div>
        </div>
      </section>

      {/* ══ Premium Join Section ══ */}
      {STUDIO_APPLY_LINKS && (
      <section className="bg-white py-24">
        <div className="mx-auto max-w-[1000px] px-6 text-center motion-fade-up">
          <Image src="/brand/logo.png" alt="" width={64} height={64} className="mx-auto mb-8 grayscale opacity-80" />
          <h2 className="heading-display text-3xl md:text-4xl mb-6">
            {t("შემოუერთდი სპორტცეკვების ოჯახს")}
          </h2>
          <p className="text-gray-500 font-medium max-w-2xl mx-auto mb-10 text-[15px] leading-relaxed">
            {t("დაარეგისტრირე შენი სტუდია ფედერაციაში. დამტკიცების შემდეგ თქვენს ათლეტებს მიენიჭებათ GID ნომერი და E-CARD. გამოცადე საერთაშორისო სპორტცეკვების სტანდარტი საქართველოში.")}
          </p>
          <Link
            href="/studio/apply"
            className="btn-red inline-block rounded-full px-10 py-4 text-[14px] font-bold uppercase tracking-widest text-white shadow-lg transition-transform hover:-translate-y-1 hover:shadow-xl"
          >
            {t("სტუდიის რეგისტრაცია")}
          </Link>
        </div>
      </section>
      )}
    </div>
  );
}
