import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/labels";
import NewsCarousel from "./NewsCarousel";
import CongressBanner from "./CongressBanner";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

const KA_MONTHS_SHORT = ["IAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export default async function Home() {
  const t = await getT();
  let news: any[] = [];
  let events: any[] = [];

  try {
    [news, events] = await Promise.all([
      db.news.findMany({
        where: { publishedAt: { not: null } },
        orderBy: { publishedAt: "desc" },
        take: 8,
      }),
      db.calendarEvent.findMany({
        where: { date: { gte: new Date(Date.now() - 864e5) } },
        orderBy: { date: "asc" },
        take: 5,
      }),
    ]);
  } catch (err) {
    console.error("Failed to load news/events for home page:", err);
  }

  return (
    <div className="bg-white">
      {/* ══ CONGRESS BANNER ══ */}
      <div className="mx-auto max-w-[1400px] px-6 pt-5 md:pt-6">
        <CongressBanner />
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
                  <span className="tnum text-[24px] font-extrabold leading-none text-black">
                    {e.date.getDate()}
                  </span>
                  <span className="mt-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#777]">
                    {KA_MONTHS_SHORT[e.date.getMonth()]}
                  </span>
                </div>

                {/* Event row */}
                <a
                  href={e.link ?? "/calendar"}
                  className={`group relative flex min-h-[58px] flex-1 items-center justify-between gap-4 overflow-hidden rounded-lg border border-gray-200 border-l-[4px] bg-white py-2.5 pl-4 pr-10 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-all hover:border-gray-300 hover:shadow-md ${
                    e.title.includes("კონგრესი") ? "border-l-[#8b1520]" : e.isIntl ? "border-l-[#f06424]" : "border-l-[#005eb8]"
                  }`}
                >
                  <span className="text-[14px] font-semibold leading-snug text-black md:text-[15px]">
                    {e.title}
                    {e.city && <span className="font-medium text-[#777]"> · {e.city}</span>}
                  </span>

                  <span className="hidden shrink-0 rounded border border-gray-300 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#666] md:block">
                    STANDARD, LATIN
                  </span>

                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition-all group-hover:translate-x-0.5 group-hover:text-black">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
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
            className="inline-block rounded-full bg-gradient-to-r from-[#8B1E0F] via-[#B83A14] to-[#4A0E05] px-10 py-4 text-[14px] font-bold uppercase tracking-widest text-white shadow-lg transition-transform hover:-translate-y-1 hover:shadow-xl"
          >
            {t("სტუდიის რეგისტრაცია")}
          </Link>
        </div>
      </section>
    </div>
  );
}
