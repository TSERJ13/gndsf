import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, Mail, TrendingUp } from "lucide-react";
import { upcomingTransitions } from "@/lib/transitions";
import { CATEGORY_LABELS } from "@/lib/labels";
import { notifyTransitions } from "@/app/portal/transitions-actions";
import { mailConfigured } from "@/lib/mail";
import { getT } from "@/lib/i18n/server";

// Server component: who moves to the next age category on 1 January.
// clubId scopes the list (club manager sees only their club); role controls
// whether the "notify leadership" button appears (trainers/managers).
export default async function CategoryTransitions({
  clubId,
  role,
  notified,
  limit = 5,
}: {
  clubId: string | null;
  role: string;
  notified?: boolean;
  limit?: number;
}) {
  const t = await getT();
  const list = await upcomingTransitions(clubId);
  if (list.length === 0) return null;

  const year = new Date().getFullYear() + 1;
  const canNotify = role === "CLUB_MANAGER" && mailConfigured();
  const initials = (n: string) => n.split(" ").map((p) => p[0]).slice(0, 2).join("");

  return (
    <details open={notified || undefined} className="group overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 transition-colors select-none hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
          <TrendingUp size={19} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-neutral-900">{t("კატეგორიის ცვლილება")}</span>
          <span className="block text-[12px] text-neutral-500">
            {t.lang === "en" ? `From 1 January ${year}` : `${year} ${t("წლის 1 იანვრიდან")}`}
          </span>
        </span>
        <span className="rounded-full bg-[#8B1E0F] px-2.5 py-0.5 text-[12px] font-bold tabular-nums text-white">{list.length}</span>
        <ChevronDown size={18} className="shrink-0 text-neutral-400 transition-transform duration-200 group-open:rotate-180" />
      </summary>

      {list.slice(0, limit).map((tx) => (
        <Link key={tx.athleteId} href={`/portal/athletes/${tx.athleteId}`} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-2.5 transition-colors hover:bg-neutral-50 active:bg-neutral-50">
          {tx.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tx.photoUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[12px] font-bold text-neutral-500">{initials(tx.name)}</span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold text-neutral-900">{tx.name}</span>
            <span className="block truncate text-[11.5px] tabular-nums text-neutral-400">
              {tx.gid}
              {!clubId && tx.clubName ? ` · ${tx.clubName}` : ""}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-[12px]">
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-semibold text-neutral-500">{t(CATEGORY_LABELS[tx.from])}</span>
            <ArrowRight size={13} className="text-neutral-300" />
            <span className="rounded-full bg-[#8B1E0F]/10 px-2 py-0.5 font-bold text-[#8B1E0F]">{t(CATEGORY_LABELS[tx.to])}</span>
          </span>
        </Link>
      ))}

      {list.length > 0 && (
        <Link href="/portal/workspace/transitions" className="flex items-center justify-center gap-1.5 border-t border-neutral-100 px-4 py-3 text-[13.5px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/[0.04]">
          {t("ყველას ნახვა და ფილტრი")} <span className="tabular-nums text-[#8B1E0F]/60">{list.length}</span> <ArrowRight size={15} />
        </Link>
      )}

      {notified ? (
        <div className="flex items-center gap-2 border-t border-neutral-100 bg-green-50 px-4 py-3 text-[13px] font-semibold text-green-800">
          <CheckCircle2 size={17} />
          {t("შეტყობინება გაეგზავნა ხელმძღვანელობას.")}
        </div>
      ) : canNotify ? (
        <form action={notifyTransitions} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-neutral-100 bg-neutral-50/60 px-4 py-3">
          <button className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#8B1E0F] px-4 text-[13.5px] font-bold text-white active:scale-[0.98]">
            <Mail size={16} />
            {t("შეატყობინე ხელმძღვანელობას")}
          </button>
          <span className="text-[11.5px] text-neutral-500">{t("წერილი გაეგზავნება პრეზიდენტს, ვიცე-პრეზიდენტს და გენერალურ მდივანს.")}</span>
        </form>
      ) : null}
    </details>
  );
}
