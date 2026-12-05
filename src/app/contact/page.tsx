
import { getT } from "@/lib/i18n/server";export async function generateMetadata() {
  const t = await getT();
  return { title: t("კონტაქტი") };
}

const MAP_LINK = "https://maps.app.goo.gl/7LgAyKk9YMC1cfNQA";
const MAP_EMBED =
  "https://maps.google.com/maps?q=41.67914,44.87897&z=17&hl=ka&output=embed";

const iconWrap =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-50 text-[#005eb8]";
const cap = "text-[11px] font-bold uppercase tracking-wider text-gray-400";

export default async function ContactPage() {
  const t = await getT();
  return (
    <div className="mx-auto max-w-[1200px] px-6 pt-16 lg:pt-24 pb-20 motion-fade-up">
      <h1 className="heading-display text-center text-4xl lg:text-5xl mb-14">{t("კონტაქტი")}</h1>

      <div className="grid gap-8 lg:grid-cols-[380px_1fr]">
        <div className="rounded-xl border border-gray-100 bg-white p-8 shadow-sm motion-fade-up motion-delay-1">
          <h2 className="mb-6 text-xl font-bold text-black">
            {t("საქართველოს სპორტცეკვების ეროვნული ფედერაცია")}
          </h2>
          <div className="space-y-5 text-[15px]">
            <div className="flex items-center gap-3">
              <div className={iconWrap}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div>
                <div className={cap}>{t("მისამართი")}</div>
                <div className="font-medium text-black">
                  {t("თბილისი, ო. ლორთქიფანიძის ქ. #2დ, 0168")}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className={iconWrap}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </div>
              <div>
                <div className={cap}>{t("ელფოსტა")}</div>
                <a href="mailto:contact@gndsf.ge" className="font-medium text-black transition-colors hover:text-[#c49a5b]">
                  contact@gndsf.ge
                </a>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className={iconWrap}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
                </svg>
              </div>
              <div>
                <div className={cap}>{t("ტელეფონი / WhatsApp")}</div>
                <a href="tel:+995599915818" className="font-medium text-black transition-colors hover:text-[#c49a5b]">
                  +995 599 91 58 18
                </a>
              </div>
            </div>
          </div>

          <a
            href={MAP_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-block border border-gray-300 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-black transition-colors hover:border-wine hover:bg-wine hover:text-white"
          >
            {t("რუკაზე გახსნა")}
          </a>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm motion-fade-up motion-delay-2">
          <iframe
            title={t("GNDSF — მისამართი რუკაზე")}
            src={MAP_EMBED}
            className="h-[360px] w-full border-0 lg:h-full lg:min-h-[420px]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
}
