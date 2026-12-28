import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser, fmtRange, isStaff } from "@/lib/seminars";
import { getT, getLang } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სემინარები და მასტერკლასები"), description: t("სპორტული ცეკვების სემინარები, კონგრესები და მასტერკლასები მწვრთნელებისთვის, ათლეტებისა და მსაჯებისთვის.") };
}

export default async function SeminarsPage() {
  const t = await getT();
  const lang = await getLang();
  const staff = isStaff(await currentUser());
  const seminars = await db.seminar.findMany({
    where: staff ? {} : { isPublished: true },
    orderBy: { startDate: "asc" },
  });
  if (seminars.length === 1 && (seminars[0].isPublished || !staff)) redirect(`/seminars/${seminars[0].slug}`);

  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-6 pt-10 pb-24">
      <h1 className="text-3xl md:text-4xl font-light uppercase tracking-wide text-black">
        {t("სემინარები და მასტერკლასები")}
      </h1>
      {seminars.length === 0 ? (
        <p className="mt-10 text-gray-500">{t("ახლო მომავალში სემინარები დაგეგმილი არ არის.")}</p>
      ) : (
        <ul className="mt-10 grid gap-4 md:grid-cols-2">
          {seminars.map((s) => (
            <li key={s.id}>
              <Link href={`/seminars/${s.slug}`} className="block border border-gray-300 bg-white p-6 hover:border-[#c49a5b] transition-colors">
                {!s.isPublished && (
                  <span className="mb-2 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{t("დრაფტი (მხოლოდ ადმინისთვის)")}</span>
                )}
                <div className="text-sm text-[#c49a5b] font-semibold">{fmtRange(s.startDate, s.endDate, lang)}</div>
                <div className="mt-1 text-xl font-semibold text-black">{(lang === "en" && s.titleEn) || s.title}</div>
                <div className="mt-1 text-sm text-gray-500">{t(s.city)}{s.venue ? ` · ${s.venue}` : ""}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
