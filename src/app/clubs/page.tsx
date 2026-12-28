import { db } from "@/lib/db";
import { STUDIO_APPLY_LINKS } from "@/lib/flags";
import Link from "next/link";
import { getLang, getT } from "@/lib/i18n/server";
import FadeImg from "@/components/FadeImg";
import { cityEn, toLatin } from "@/lib/translit";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("კლუბები"), description: t("სპორტული ცეკვების კლუბები საქართველოში: ქალაქები, კონტაქტები და ათლეტები.") };
}

export default async function ClubsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const t = await getT();
  const q = ((await searchParams).q ?? "").trim();
  const en = (await getLang()) === "en";
  let clubs: any[] = [];
  try {
    clubs = await db.club.findMany({
      where: { isActive: true },
      include: { _count: { select: { memberships: { where: { endDate: null } } } } },
      orderBy: { name: "asc" },
    });
  } catch (err) {
    console.error("ClubsPage DB error:", err);
  }
  // match the name, English name or city, in Georgian or Latin letters
  if (q) {
    const norm = (x: string | null | undefined) => (x ?? "").toLowerCase();
    const needle = norm(q), needleLat = norm(toLatin(q));
    clubs = clubs.filter((c) => {
      const hay = [c.name, c.nameEn, c.city, toLatin(c.name ?? ""), toLatin(c.city ?? ""), cityEn(c.city ?? "")].map(norm).join(" | ");
      return hay.includes(needle) || hay.includes(needleLat);
    });
  }
  
  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-6 pt-10 pb-24">
      <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl md:text-4xl lg:text-[40px] font-light uppercase text-black tracking-wide">
          {t("რეგისტრირებული კლუბები")}
        </h1>
        {STUDIO_APPLY_LINKS && <Link
          href="/studio/apply"
          className="btn-red self-start rounded-full px-6 py-2.5 text-[14px] font-bold text-white shadow-sm transition-colors"
        >
          {t("+ სტუდიის რეგისტრაცია")}
        </Link>}
      </div>

      {/* Search Bar matching WDSF */}
      <form className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-12">
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={t("კლუბის ძებნა...")}
            className="w-full sm:w-[320px] rounded-full border border-gray-300 bg-white px-5 py-2.5 text-[14px] outline-none transition-all placeholder:text-gray-400 focus:border-[#B83A14]"
          />
          <div className="flex items-center gap-2">
            <button type="submit" className="btn-red rounded-full transition-colors px-6 py-2.5 text-[14px] font-bold text-white shadow-sm">
              {t("ძებნა")}
            </button>
            <Link href="/clubs" className="btn-red rounded-full transition-colors px-6 py-2.5 text-[14px] font-bold text-white shadow-sm inline-block">
              {t("გასუფთავება")}
            </Link>
          </div>
        </div>
      </form>

      {/* Grid of Clubs matching WDSF exactly */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {clubs.map((c) => (
          <Link key={c.id} href={`/clubs/${c.id}`} className="flex h-full flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[0_4px_20px_rgb(0,0,0,0.05)] transition-transform hover:-translate-y-1">
            <div className="flex flex-1 flex-col items-center px-5 pt-7 text-center">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-gray-100">
                {c.logoUrl ? (
                  <FadeImg src={c.logoUrl} alt={c.name} loading="lazy" className="object-cover" />
                ) : (
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400">
                    <path d="M3 21h18" />
                    <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16" />
                    <path d="M9 21v-4a2 2 0 0 1 4 0v4" />
                    <path d="M9 7h6" />
                    <path d="M9 11h6" />
                    <path d="M9 15h6" />
                  </svg>
                )}
              </div>
              <div className="mt-4 text-[16px] font-bold leading-snug text-black">{(en || c.nameLang === "en") && c.nameEn ? c.nameEn : c.name}</div>
              {c.nameEn && <div className="mt-0.5 text-[13px] leading-snug text-gray-500">{(en || c.nameLang === "en") ? c.name : c.nameEn}</div>}
              <div className="mb-5 mt-2 text-[13px] text-gray-500">{t("ქალაქი")}: {en ? cityEn(c.city) : c.city}</div>
            </div>
            <div className="mt-auto flex items-center justify-between border-t border-gray-100 px-5 py-3.5 text-[14px] font-bold text-black">
              <span>{t("საქართველო")} (GEO)</span>
              <span className="text-[#B83A14]">{c._count.memberships} {t("ათლ.")}</span>
            </div>
          </Link>
        ))}
        {clubs.length === 0 && (
          <div className="col-span-full py-10 text-center text-gray-500">
            {t("კლუბები არ მოიძებნა.")}
          </div>
        )}
      </div>
    </div>
  );
}
