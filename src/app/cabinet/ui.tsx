import Link from "next/link";
import { CATEGORY_LABELS, DISCIPLINE_LABELS, FORMAT_LABELS } from "@/lib/labels";
import type { loadCabinet } from "@/lib/cabinetData";

type Data = Awaited<ReturnType<typeof loadCabinet>>;
type T = ((s: string) => string) & { lang: "ka" | "en" };

export const RED = "#8B1E0F";
export const box = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5";
export const h2 = "mb-3 px-1 text-[12px] font-bold uppercase tracking-[0.12em] text-neutral-500";
export const input =
  "mt-1 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-[16px] outline-none focus:border-[#8B1E0F]";
export const btn =
  "w-full rounded-full bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] px-6 py-3 text-[15px] font-bold text-white sm:w-auto";

export function Page({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl space-y-7 px-4 pb-12 pt-6">
      {title && <h1 className="px-1 text-[22px] font-bold tracking-tight">{title}</h1>}
      {children}
    </div>
  );
}

export function RankingCard({ r, t }: { r: Data["rankings"][number]; t: T }) {
  return (
    <div className={`${box} flex items-center gap-4`}>
      <div className="flex w-16 shrink-0 flex-col items-center">
        <span className="tnum text-[28px] font-bold leading-none" style={{ color: RED }}>#{r.position}</span>
        {r.prevPosition && r.prevPosition !== r.position && (
          <span className={`tnum mt-1 text-xs font-semibold ${r.position < r.prevPosition ? "text-green-600" : "text-red-600"}`}>
            {r.position < r.prevPosition ? "▲" : "▼"}{Math.abs(r.prevPosition - r.position)}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] font-semibold leading-snug">
          {CATEGORY_LABELS[r.ageCategory]} · {DISCIPLINE_LABELS[r.discipline]}
        </div>
        <div className="mt-0.5 text-[12.5px] text-neutral-500">{t(FORMAT_LABELS[r.format])}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className="tnum text-[18px] font-bold">{r.totalPoints}</div>
        <div className="text-[10px] uppercase tracking-wider text-neutral-400">{t("ქულა")}</div>
      </div>
    </div>
  );
}

export function ResultItem({ e, athleteId, t, fmtDate }: { e: Data["entries"][number]; athleteId: string; t: T; fmtDate: (d: Date) => string }) {
  const partner = e.partnership
    ? e.partnership.leaderId === athleteId ? e.partnership.follower : e.partnership.leader
    : null;
  return (
    <li className={`${box} flex items-start gap-3`}>
      <div className="min-w-0 flex-1">
        <Link href={`/competitions/${e.event.competitionId}`} className="block text-[15px] font-bold leading-snug">
          {e.event.competition.name}
        </Link>
        <div className="tnum mt-0.5 text-[12.5px] text-neutral-500">
          {fmtDate(e.event.competition.startDate)} · {e.event.competition.city}
        </div>
        <div className="mt-1.5 text-[12.5px] text-neutral-600">
          {CATEGORY_LABELS[e.ageCategorySnapshot]} · {DISCIPLINE_LABELS[e.event.discipline]}
        </div>
        <div className="text-[12.5px] text-neutral-500">
          {partner ? `${partner.firstName} ${partner.lastName}` : t("სოლო")}
          {e.club?.name ? ` · ${e.club.name}` : ""}
        </div>
      </div>
      <div className="tnum shrink-0 rounded-xl px-3 py-1.5 text-[18px] font-bold text-white" style={{ background: RED }}>
        {e.result ? `#${e.result.placement}` : "—"}
      </div>
    </li>
  );
}
