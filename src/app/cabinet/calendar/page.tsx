import { getT } from "@/lib/i18n/server";
import { fmtDate as fmtDateBase } from "@/lib/labels";
import { loadUpcoming, daysUntil } from "@/lib/athleteApp";
import { loadCabinet } from "@/lib/cabinetData";
import { Page, box, h2, RED } from "../ui";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ტურნირების კალენდარი") };
}

function DateBox({ date, lang, strong = false }: { date: Date; lang: "ka" | "en"; strong?: boolean }) {
  return (
    <div className={`w-14 shrink-0 rounded-xl py-1.5 text-center ${strong ? "text-white" : "bg-[#f6f3f1]"}`} style={strong ? { background: RED } : undefined}>
      <div className="tnum text-[20px] font-bold leading-none" style={strong ? undefined : { color: RED }}>{date.getDate()}</div>
      <div className={`mt-0.5 text-[10px] font-semibold uppercase ${strong ? "text-white/80" : "text-neutral-500"}`}>
        {new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ka-GE", { month: "short" }).format(date)}
      </div>
    </div>
  );
}

export default async function CabinetCalendar() {
  await loadCabinet(); // auth gate
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const upcoming = await loadUpcoming();
  const title = (e: { title: string; titleEn: string | null }) => (t.lang === "en" && e.titleEn ? e.titleEn : e.title);
  const when = (n: number) => (n <= 0 ? t("დღეს") : n === 1 ? t("ხვალ") : t.lang === "en" ? `in ${n} days` : `${n} ${t("დღეში")}`);
  const [next, ...later] = upcoming.competitions;

  return (
    <Page title={t("ტურნირების კალენდარი")}>
      <section>
        <h2 className={h2}>{t("შემდეგი შეჯიბრება")}</h2>
        {next ? (
          <div className={`${box} flex items-center gap-3.5`}>
            <DateBox date={next.date} lang={t.lang} strong />
            <div className="min-w-0 flex-1">
              <div className="text-[15.5px] font-bold leading-snug">{title(next)}</div>
              <div className="mt-0.5 text-[12.5px] text-neutral-500">{next.city} · {fmtDate(next.date)}</div>
            </div>
            <div className="shrink-0 text-right">
              <div className="rounded-full px-3 py-1 text-[12px] font-bold text-white" style={{ background: RED }}>{when(daysUntil(next.date))}</div>
              {next.isIntl && <div className="mt-1 text-[10px] font-bold uppercase text-[#f06424]">{t("საერთაშორისო")}</div>}
            </div>
          </div>
        ) : (
          <div className={`${box} text-sm text-neutral-500`}>{t("უახლოეს დროს შეჯიბრება არ არის.")}</div>
        )}
      </section>

      {later.length > 0 && (
        <section>
          <h2 className={h2}>{t("უახლოესი შეჯიბრებები")}</h2>
          <ul className="space-y-2.5">
            {later.map((e) => (
              <li key={e.id} className={`${box} flex items-center gap-3`}>
                <DateBox date={e.date} lang={t.lang} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold leading-snug">{title(e)}</div>
                  <div className="text-[12.5px] text-neutral-500">{e.city} · {when(daysUntil(e.date))}</div>
                </div>
                {e.isIntl && <span className="shrink-0 rounded-full bg-[#f06424] px-2.5 py-0.5 text-[10px] font-bold text-white">{t("საერთაშორისო")}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {upcoming.federation.length > 0 && (
        <section>
          <h2 className={h2}>{t("ფედერაციის ღონისძიებები")}</h2>
          <ul className="space-y-2.5">
            {upcoming.federation.map((e) => (
              <li key={e.id} className={`${box} flex items-center gap-3 border-l-4 border-l-[#c49a5b]`}>
                <DateBox date={e.date} lang={t.lang} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold leading-snug">{title(e)}</div>
                  <div className="text-[12.5px] text-neutral-500">{e.city} · {fmtDate(e.date)}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
