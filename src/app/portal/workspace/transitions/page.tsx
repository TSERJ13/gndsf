import Link from "next/link";
import { matchesAll } from "@/lib/nameSearch";
import { ArrowRight, TrendingUp } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import BackLink from "@/components/portal/BackLink";
import ListFilter from "@/components/portal/ListFilter";
import { requireUser } from "@/lib/rbac";
import { db } from "@/lib/db";
import { upcomingTransitions } from "@/lib/transitions";
import { CATEGORY_LABELS } from "@/lib/labels";
import { clubName as clubDisplay } from "@/lib/clubName";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("კატეგორიის ცვლილება") };
}

// Everyone who moves to the next age category on 1 January — full list with search and filters.
export default async function TransitionsPage({ searchParams }: { searchParams: Promise<{ q?: string; club?: string; to?: string }> }) {
  const t = await getT();
  const user = await requireUser();
  const sp = await searchParams;
  const mineOnly = user.role === "CLUB_MANAGER" ? (user.clubId ?? null) : null;
  const all = await upcomingTransitions(mineOnly);
  const clubs = mineOnly ? [] : await db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, nameEn: true, nameLang: true } });

  const q = (sp.q ?? "").trim().toLowerCase();
  const byClub = all.filter((x) => !sp.club || x.clubId === sp.club);
  const counts = new Map<string, number>();
  byClub.forEach((x) => counts.set(x.to, (counts.get(x.to) ?? 0) + 1));
  const list = byClub.filter((x) => (!sp.to || x.to === sp.to) && (!q || matchesAll(q, [x.name, x.gid])));
  const year = new Date().getFullYear() + 1;
  const initials = (n: string) => n.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const href = (to: string) => {
    const p = new URLSearchParams();
    if (sp.q) p.set("q", sp.q);
    if (sp.club) p.set("club", sp.club);
    if (to) p.set("to", to);
    return `/portal/workspace/transitions${p.toString() ? `?${p}` : ""}`;
  };
  const chip = (on: boolean) =>
    `inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${on ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"}`;

  return (
    <div>
      <BackLink href="/portal/workspace" label="სამუშაო სივრცე" />
      <PageTitle icon={TrendingUp} count={all.length} subtitle={t.lang === "en" ? `From 1 January ${year}` : `${year} ${t("წლის 1 იანვრიდან")}`}>
        {t("კატეგორიის ცვლილება")}
      </PageTitle>

      <div className="mt-5">
        <ListFilter placeholder={t("ძებნა: სახელი, GID…")} clubs={clubs.map((c) => ({ value: c.id, label: clubDisplay(c) ?? c.name }))} />
      </div>
      <nav className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
        <Link replace scroll={false} href={href("")} className={chip(!sp.to)}>
          {t("ყველა")} <span className={!sp.to ? "text-white/75" : "text-neutral-400"}>{byClub.length}</span>
        </Link>
        {[...counts.entries()].map(([to, n]) => (
          <Link key={to} replace scroll={false} href={href(to)} className={chip(sp.to === to)}>
            → {t(CATEGORY_LABELS[to as keyof typeof CATEGORY_LABELS])} <span className={sp.to === to ? "text-white/75" : "text-neutral-400"}>{n}</span>
          </Link>
        ))}
      </nav>

      <ul className="mt-4 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {list.map((tx) => (
          <li key={tx.athleteId}>
            <Link href={`/portal/athletes/${tx.athleteId}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-neutral-50">
              {tx.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tx.photoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[12px] font-bold text-neutral-500">{initials(tx.name)}</span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{tx.name}</span>
                <span className="block truncate text-[12px] tabular-nums text-neutral-400">
                  {tx.gid}
                  {!mineOnly && tx.clubName ? ` · ${tx.clubName}` : ""}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 text-[12px]">
                <span className="hidden rounded-full bg-neutral-100 px-2 py-0.5 font-semibold text-neutral-500 sm:inline">{t(CATEGORY_LABELS[tx.from])}</span>
                <ArrowRight size={13} className="hidden text-neutral-300 sm:inline" />
                <span className="rounded-full bg-[#8B1E0F]/10 px-2 py-0.5 font-bold text-[#8B1E0F]">{t(CATEGORY_LABELS[tx.to])}</span>
              </span>
            </Link>
          </li>
        ))}
        {list.length === 0 && <li className="px-4 py-10 text-center text-[14px] text-neutral-500">{t("ვერაფერი მოიძებნა")}</li>}
      </ul>
    </div>
  );
}
