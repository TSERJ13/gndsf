import PageTitle from "@/components/portal/PageTitle";
import BackLink from "@/components/portal/BackLink";
import ListFilter from "@/components/portal/ListFilter";
import DeleteAthleteCardButton from "../athletes/DeleteAthleteCardButton";
import QuickPhoto from "@/components/portal/QuickPhoto";
import { uploadAthletePhotoAction } from "../athletes/actions";
import { ChevronRight, HeartHandshake, User } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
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
export default async function SoloPage({ searchParams }: { searchParams: Promise<{ show?: string; q?: string; club?: string }> }) {
  const t = await getT();
  const sp = await searchParams;
  const boysTab = sp.show === "boys";
  const q = (sp.q ?? "").trim();
  const clubQ = sp.club ?? "";
  const user = await requireUser();
  const scope = clubScope(user);
  if (!scope && !can(user, "ATHLETE_MANAGE_ALL")) redirect("/portal");

  const all = await db.athlete.findMany({
    where: {
      isActive: true,
      status: "APPROVED",
      asLeader: { none: { endDate: null } },
      asFollower: { none: { endDate: null } },
      ...(scope
        ? { clubMemberships: { some: { clubId: scope.clubId, endDate: null } } }
        : clubQ
          ? { clubMemberships: { some: { clubId: clubQ, endDate: null } } }
          : {}),
      ...(q
        ? { AND: q.split(/\s+/).map((w) => ({ OR: [{ firstName: { contains: w, mode: "insensitive" as const } }, { lastName: { contains: w, mode: "insensitive" as const } }, { firstNameEn: { contains: w, mode: "insensitive" as const } }, { lastNameEn: { contains: w, mode: "insensitive" as const } }, { gid: { contains: w, mode: "insensitive" as const } }] })) }
        : {}),
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 300,
    include: { clubMemberships: { where: { endDate: null }, include: { club: { select: { name: true, nameEn: true, nameLang: true } } }, take: 1 } },
  });
  const filterClubs = scope ? [] : await db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, nameEn: true, nameLang: true } });
  const canDelete = can(user, "ATHLETE_DELETE");
  const canPhoto = can(user, "ATHLETE_MANAGE_ALL") || (!!scope && can(user, "ATHLETE_MANAGE_OWN_CLUB"));
  const athletes = all.filter((a) => a.gender === "FEMALE");
  const boys = all.filter((a) => a.gender !== "FEMALE");
  const row = (a: (typeof all)[number]) => (
    <li key={a.id} className="flex items-center pr-2 transition-colors hover:bg-neutral-50">
      <Link href={`/portal/athletes/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 pr-2 sm:pl-4">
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
      <Link
        href={`/portal/partnerships?new=1&${a.gender === "FEMALE" ? "follower" : "leader"}=${a.id}`}
        title={t("დაწყვილება")}
        className="mr-1 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 text-[12.5px] font-semibold text-[#8B1E0F] hover:border-[#8B1E0F]/40 sm:px-3"
      >
        <HeartHandshake size={15} />
        <span className="hidden sm:inline">{t("დაწყვილება")}</span>
      </Link>
      {canPhoto && <QuickPhoto action={uploadAthletePhotoAction} id={a.id} back="/portal/solo" current={a.photoUrl} />}
      {canDelete && <DeleteAthleteCardButton athleteId={a.id} />}
    </li>
  );
  const chip = (on: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${on ? "bg-[#8B1E0F] text-white" : "border border-neutral-300 bg-white text-neutral-600"}`;
  const list = boysTab ? boys : athletes;

  return (
    <div>
      <div className="md:hidden"><BackLink /></div>
      <PageTitle
        icon={User}
        count={athletes.length}
        subtitle={boysTab ? t("ბიჭები მხოლოდ წყვილში ცეკვავენ — ტურნირამდე დააწყვილეთ.") : t("გოგონები, რომლებსაც ამჟამად წყვილი არ ჰყავთ.")}
      >
        {t("სოლო")}
      </PageTitle>

      <nav className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
        <Link replace scroll={false} href="/portal/solo" className={chip(!boysTab)}>{t("გოგონები")} <span className="tabular-nums opacity-70">{athletes.length}</span></Link>
        <Link replace scroll={false} href="/portal/solo?show=boys" className={chip(boysTab)}>{t("დასაწყვილებელი ბიჭები")} <span className="tabular-nums opacity-70">{boys.length}</span></Link>
      </nav>
      <div className="mt-3">
        <ListFilter placeholder={t("ძებნა: სახელი, GID…")} clubs={filterClubs.map((c) => ({ value: c.id, label: clubDisplay(c) ?? c.name }))} />
      </div>

      <ul className="mt-4 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {list.map(row)}
        {list.length === 0 && <li className="py-12 text-center text-neutral-500">{q || clubQ ? t("ვერაფერი მოიძებნა") : boysTab ? t("დასაწყვილებელი ბიჭი არ არის.") : t("სოლო გოგონა არ არის.")}</li>}
      </ul>
    </div>
  );
}
