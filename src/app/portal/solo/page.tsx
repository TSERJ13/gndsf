import BackLink from "@/components/portal/BackLink";
import { ChevronRight, HeartHandshake } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, clubScope, REGISTRY_ADMINS } from "@/lib/rbac";
import { AthletePhoto } from "@/components/Photo";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სოლო · პორტალი") };
}

// Solo dancers = approved girls with no active partner. Boys dance in couples
// only, so a boy without a partner is listed separately as "to be paired".
export default async function SoloPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const t = await getT();
  const boysTab = (await searchParams).show === "boys";
  const user = await requireUser();
  const scope = clubScope(user);
  if (!scope && !REGISTRY_ADMINS.includes(user.role)) redirect("/portal");

  const all = await db.athlete.findMany({
    where: {
      isActive: true,
      status: "APPROVED",
      asLeader: { none: { endDate: null } },
      asFollower: { none: { endDate: null } },
      ...(scope ? { clubMemberships: { some: { clubId: scope.clubId, endDate: null } } } : {}),
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 300,
    include: { clubMemberships: { where: { endDate: null }, include: { club: { select: { name: true, nameEn: true, nameLang: true } } }, take: 1 } },
  });
  const athletes = all.filter((a) => a.gender === "FEMALE");
  const boys = all.filter((a) => a.gender !== "FEMALE");
  const row = (a: (typeof all)[number]) => (
    <li key={a.id}>
      <Link href={`/portal/athletes/${a.id}`} className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-neutral-50 sm:px-4">
        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-neutral-100">
          <AthletePhoto athlete={a} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold text-neutral-900">{a.firstName} {a.lastName}</span>
          <span className="block truncate text-[12.5px] text-neutral-500">
            {a.birthDate.getUTCFullYear()} · {scope ? a.gid : clubDisplay(a.clubMemberships[0]?.club) ?? a.gid}
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-neutral-300" />
      </Link>
    </li>
  );
  const chip = (on: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${on ? "bg-[#8B1E0F] text-white" : "border border-neutral-300 bg-white text-neutral-600"}`;
  const list = boysTab ? boys : athletes;

  return (
    <div>
      <BackLink />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold leading-tight text-neutral-900">
          {t("სოლო")} <span className="text-[18px] font-semibold tabular-nums text-neutral-400">{athletes.length}</span>
        </h1>
        <Link href="/portal/partnerships#new" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#8B1E0F] px-3.5 text-[14px] font-bold text-[#8B1E0F]">
          <HeartHandshake size={17} />
          {t("დაწყვილება")}
        </Link>
      </div>
      <p className="mt-1 text-[12.5px] text-neutral-500">
        {boysTab ? t("ბიჭები მხოლოდ წყვილში ცეკვავენ — ტურნირამდე დააწყვილეთ.") : t("გოგონები, რომლებსაც ამჟამად წყვილი არ ჰყავთ.")}
      </p>

      <nav className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
        <Link replace scroll={false} href="/portal/solo" className={chip(!boysTab)}>{t("გოგონები")} <span className="tabular-nums opacity-70">{athletes.length}</span></Link>
        <Link replace scroll={false} href="/portal/solo?show=boys" className={chip(boysTab)}>{t("დასაწყვილებელი ბიჭები")} <span className="tabular-nums opacity-70">{boys.length}</span></Link>
      </nav>

      <ul className="mt-4 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {list.map(row)}
        {list.length === 0 && <li className="py-12 text-center text-neutral-500">{boysTab ? t("დასაწყვილებელი ბიჭი არ არის.") : t("სოლო გოგონა არ არის.")}</li>}
      </ul>
    </div>
  );
}
