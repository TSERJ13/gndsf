import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { loadCabinet } from "@/lib/cabinetData";
import { fmtDate as fmtDateBase } from "@/lib/labels";
import { Page, ResultItem, RED, box } from "../ui";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ტურნირების ისტორია") };
}

export default async function CabinetResults() {
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const { athlete, entries } = await loadCabinet();
  return (
    <Page title={t("ტურნირების ისტორია")}>
      <ul className="space-y-2.5">
        {entries.map((e) => <ResultItem key={e.id} e={e} athleteId={athlete.id} t={t} fmtDate={fmtDate} />)}
        {entries.length === 0 && (
          <li className={`${box} text-sm text-neutral-500`}>{t("შეჯიბრებებში ჯერ არ მიგიღიათ მონაწილეობა.")}</li>
        )}
      </ul>
      {athlete.status === "APPROVED" && (
        <Link href={`/athletes/${athlete.id}`} className="block px-1 text-[13px] font-semibold" style={{ color: RED }}>
          {t("ჩემი საჯარო პროფილი →")}
        </Link>
      )}
    </Page>
  );
}
