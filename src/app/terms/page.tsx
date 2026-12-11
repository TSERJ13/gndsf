import Link from "next/link";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("წესები და პირობები") };
}

// Terms text is pasted by the federation in the portal (Settings) and kept
// in SiteSetting "terms.text"; until then a "coming soon" note shows.
const TERMS_KEY = "terms.text";

export default async function TermsPage() {
  const t = await getT();
  let terms = "";
  try {
    terms = (await db.siteSetting.findUnique({ where: { key: TERMS_KEY } }))?.value.trim() ?? "";
  } catch {
    /* page still renders */
  }
  const paragraphs = terms.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  const what = [
    ["/athletes", "ათლეტთა რეესტრი და E-CARD"],
    ["/competitions", "შეჯიბრებები და შედეგები"],
    ["/rankings", "ეროვნული რეიტინგი"],
    ["/seminars", "სემინარები და გამოცდები"],
  ];

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-20 pt-8 sm:px-6 lg:pt-16">
      <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#8B1E0F]">GNDSF</p>
      <h1 className="mt-2 text-[28px] font-bold leading-tight text-neutral-900 sm:text-[34px]">{t("წესები და პირობები")}</h1>

      <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-[13px] font-bold uppercase tracking-wider text-[#8B1E0F]">{t("ფედერაციის შესახებ")}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-neutral-700">
          {t("საქართველოს სპორტცეკვების ეროვნული ფედერაცია აერთიანებს ქვეყნის სპორტული ცეკვის სტუდიებს, ათლეტებსა და მწვრთნელებს. ფედერაცია აწარმოებს ათლეტთა რეესტრს, ატარებს შეჯიბრებებსა და სემინარებს და ითვლის ეროვნულ რეიტინგს.")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {what.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-full border border-neutral-200 px-3 py-1.5 text-[13px] font-medium text-neutral-700 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
              {t(label)}
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-[20px] font-bold text-neutral-900">{t("წესები და პირობები")}</h2>
        {paragraphs.length ? (
          <div className="mt-3 space-y-4 text-[15px] leading-relaxed text-neutral-700">
            {paragraphs.map((p, i) => (
              <p key={i} className="whitespace-pre-line">{p}</p>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-5 text-[15px] text-neutral-600">
            {t("წესები და პირობები მალე დაემატება.")}
          </p>
        )}
        <p className="mt-6 text-[14px] text-neutral-600">
          {t("პერსონალური მონაცემების დამუშავება:")}{" "}
          <Link href="/privacy" className="font-medium text-[#8B1E0F] underline underline-offset-2">{t("კონფიდენციალურობის პოლიტიკა")}</Link>
        </p>
      </section>
    </div>
  );
}
