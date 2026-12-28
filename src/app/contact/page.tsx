import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("კონტაქტი"), description: t("საქართველოს სპორტული ცეკვების ეროვნული ფედერაციის კონტაქტი: მისამართი, ტელეფონი და ელფოსტა.") };
}

const PHONE = "+995599915818";
const PHONE_LABEL = "+995 599 91 58 18";
const EMAIL = "contact@gndsf.ge";
const MAP_LINK = "https://maps.app.goo.gl/7LgAyKk9YMC1cfNQA";
const MAP_EMBED = "https://maps.google.com/maps?q=41.67914,44.87897&z=16&hl=ka&output=embed";

const I = {
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z",
  mail: "M3 6h18v12H3V6Zm0 1 9 7 9-7",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0ZM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  chat: "M4 20l1.3-3.9A8 8 0 1 1 8 19.1L4 20Z",
  arrow: "M7 17 17 7M9 7h8v8",
};
const Icon = ({ d, size = 22 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

const card = "rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6 flex flex-col";
const action =
  "inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-[14px] font-bold transition-colors";

export default async function ContactPage() {
  const t = await getT();
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pb-20 pt-8 sm:px-6 lg:pt-16">
      <header className="max-w-2xl">
        <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#8B1E0F]">GNDSF</p>
        <h1 className="mt-2 text-[28px] font-bold leading-tight text-neutral-900 sm:text-[36px]">{t("კონტაქტი")}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-neutral-600">
          {t("საქართველოს სპორტცეკვების ეროვნული ფედერაცია")}
        </p>
      </header>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {/* phone / WhatsApp */}
        <section className={card}>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
            <Icon d={I.phone} />
          </div>
          <h2 className="mt-4 text-[13px] font-bold text-neutral-500">{t("ტელეფონი / WhatsApp")}</h2>
          <a href={`tel:${PHONE}`} className="mt-1 block break-words text-[18px] font-bold tabular-nums text-neutral-900">
            {PHONE_LABEL}
          </a>
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <a href={`tel:${PHONE}`} className={`${action} bg-[#8B1E0F] text-white hover:bg-[#741909]`}>
              <Icon d={I.phone} size={18} />
              {t("დარეკვა")}
            </a>
            <a href={`https://wa.me/${PHONE.slice(1)}`} target="_blank" rel="noopener noreferrer" className={`${action} border border-neutral-300 text-neutral-800 hover:border-[#1f9d55] hover:text-[#1f9d55]`}>
              <Icon d={I.chat} size={18} />
              {t("WhatsApp")}
            </a>
          </div>
        </section>

        {/* e-mail */}
        <section className={card}>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
            <Icon d={I.mail} />
          </div>
          <h2 className="mt-4 text-[13px] font-bold text-neutral-500">{t("ელფოსტა")}</h2>
          <a href={`mailto:${EMAIL}`} className="mt-1 block break-all text-[18px] font-bold text-neutral-900">
            {EMAIL}
          </a>
          <div className="mt-auto flex pt-4">
            <a href={`mailto:${EMAIL}`} className={`${action} border border-neutral-300 text-neutral-800 hover:border-[#8B1E0F] hover:text-[#8B1E0F]`}>
              <Icon d={I.mail} size={18} />
              {t("მოგვწერეთ")}
            </a>
          </div>
        </section>

        {/* address */}
        <section className={card}>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
            <Icon d={I.pin} />
          </div>
          <h2 className="mt-4 text-[13px] font-bold text-neutral-500">{t("მისამართი")}</h2>
          <p className="mt-1 break-words text-[16px] font-bold leading-snug text-neutral-900">
            {t("თბილისი, ო. ლორთქიფანიძის ქ. #2დ, 0168")}
          </p>
          <div className="mt-auto flex pt-4">
            <a href={MAP_LINK} target="_blank" rel="noopener noreferrer" className={`${action} border border-neutral-300 text-neutral-800 hover:border-[#8B1E0F] hover:text-[#8B1E0F]`}>
              <Icon d={I.arrow} size={18} />
              {t("რუკაზე გახსნა")}
            </a>
          </div>
        </section>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 shadow-sm">
        <iframe
          title={t("GNDSF — მისამართი რუკაზე")}
          src={MAP_EMBED}
          className="block h-[300px] w-full border-0 sm:h-[420px]"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>
    </div>
  );
}
