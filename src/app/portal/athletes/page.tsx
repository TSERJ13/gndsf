import PageTitle from "@/components/portal/PageTitle";
import Link from "next/link";
import FadeImg from "@/components/FadeImg";
import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
import { CATEGORY_LABELS, categoryFor, fmtDate } from "@/lib/labels";
import DeleteAthleteCardButton from "./DeleteAthleteCardButton";
import QuickPhoto from "@/components/portal/QuickPhoto";
import { uploadAthletePhotoAction } from "./actions";
import FilterBar, { type Filters } from "./FilterBar";
import BackLink from "@/components/portal/BackLink";
import { Plus, Users, FileX, FileClock, BadgeCheck, FileWarning, HeartHandshake, User } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ათლეტები · ადმინი") };
}

const STATUS_TABS = [
  { key: "", label: "ყველა" },
  { key: "PENDING", label: "განხილვაში" },
  { key: "REJECTED", label: "დაბრუნებული" },
  { key: "APPROVED", label: "დამტკიცებული" },
] as const;

const STATUS_BADGE: Record<string, { text: string; cls: string }> = {
  PENDING: { text: "განხილვაში", cls: "bg-amber-100 text-amber-800" },
  REJECTED: { text: "დაბრუნდა", cls: "bg-red-100 text-red-800" },
};

const ERRORS: Record<string, string> = {
  club: "აირჩიეთ კლუბი.",
  contact: "არასრულწლოვნისთვის საჭიროა მშობლის სახელი და ელფოსტა, სრულწლოვნისთვის — ათლეტის ელფოსტა.",
  exists: "ამ პირადი ნომრით ათლეტი უკვე რეგისტრირებულია",
  fields: "შეავსეთ ყველა სავალდებულო ველი.",
};

export default async function AdminAthletes({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; gid?: string; status?: string; q?: string; club?: string; city?: string; cat?: string; pair?: string; docs?: string }>;
}) {
  const t = await getT();
  const user = await requireUser();
  const scope = clubScope(user);
  const sp = await searchParams;
  const { error, gid: existingGid, status: statusParam } = sp;
  const f: Filters = { q: (sp.q ?? "").trim(), club: sp.club ?? "", city: sp.city ?? "", cat: sp.cat ?? "", pair: sp.pair ?? "", docs: sp.docs ?? "", status: statusParam ?? "" };
  const status = ["PENDING", "REJECTED", "APPROVED"].includes(statusParam ?? "") ? statusParam : "";
  const canCreateAny = can(user, "ATHLETE_MANAGE_ALL");
  const canCreateOwnClub = can(user, "ATHLETE_MANAGE_OWN_CLUB");
  const canCreate = canCreateAny || canCreateOwnClub;
  const ownClub = scope && canCreateOwnClub
    ? await db.club.findUnique({ where: { id: scope.clubId } })
    : null;

  const [athletes, clubs] = await Promise.all([
    db.athlete.findMany({
      where: {
        isActive: true,
        ...(status ? { status: status as "PENDING" | "REJECTED" | "APPROVED" } : {}),
        ...(scope
          ? { clubMemberships: { some: { clubId: scope.clubId, endDate: null } } }
          : {}),
      },
      include: {
        clubMemberships: { where: { endDate: null }, include: { club: true } },
        documents: { select: { verifyStatus: true } },
        asLeader: { where: { endDate: null }, select: { id: true } },
        asFollower: { where: { endDate: null }, select: { id: true } },
      },
      orderBy: [{ status: "desc" }, { gid: "asc" }],
    }),
    db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);

  const statusCounts = await db.athlete.groupBy({
    by: ["status"],
    where: { isActive: true, ...(scope ? { clubMemberships: { some: { clubId: scope.clubId, endDate: null } } } : {}) },
    _count: true,
  });
  const counts: Record<string, number> = { "": statusCounts.reduce((n, x) => n + x._count, 0) };
  for (const x of statusCounts) counts[x.status] = x._count;
  const docState = (a: (typeof athletes)[number]) => {
    const st = a.documents.map((d: { verifyStatus: string | null }) => d.verifyStatus);
    if (st.length === 0) return "none";
    if (st.includes("MISMATCH")) return "mismatch";
    if (st.includes("MATCH")) return "verified";
    return "unchecked";
  };
  const ql = f.q.toLowerCase();
  const list = athletes.filter((a: (typeof athletes)[number]) => {
    const club = a.clubMemberships[0]?.club;
    if (f.club && club?.id !== f.club) return false;
    if (f.city && club?.city !== f.city) return false;
    if (f.cat && categoryFor(a.birthDate) !== f.cat) return false;
    const inCouple = a.asLeader.length + a.asFollower.length > 0;
    if (f.pair === "couple" && !inCouple) return false;
    if (f.pair === "solo" && inCouple) return false;
    if (f.docs && docState(a) !== f.docs) return false;
    if (ql) {
      const hay = `${a.firstName} ${a.lastName} ${a.firstNameEn ?? ""} ${a.lastNameEn ?? ""} ${a.gid} ${a.personalNumber ?? ""} ${clubDisplay(club) ?? ""} ${club?.city ?? ""}`.toLowerCase();
      if (!hay.includes(ql)) return false;
    }
    return true;
  });
  const cities = Array.from(new Set(clubs.map((c: { city: string }) => c.city).filter(Boolean))).sort() as string[];
  const DOC_BADGE: Record<string, { text: string; cls: string; Icon: typeof FileX }> = {
    none: { text: t("დოკუმენტი არ აქვს"), cls: "bg-red-50 text-red-600", Icon: FileX },
    unchecked: { text: t("არაა შემოწმებული"), cls: "bg-amber-50 text-amber-600", Icon: FileClock },
    verified: { text: t("შემოწმებულია"), cls: "bg-green-50 text-green-700", Icon: BadgeCheck },
    mismatch: { text: t("არ ემთხვევა"), cls: "bg-red-100 text-red-700", Icon: FileWarning },
  };

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div>
      <div className="md:hidden"><BackLink /></div>
      <PageTitle
        icon={Users}
        count={athletes.length}
        subtitle={scope ? t("ახალი ათლეტი ფედერაციის დამტკიცებას გადის.") : undefined}
        action={canCreate && (
          <Link href="/portal/athletes/new" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#8B1E0F] px-4 text-[14px] font-bold text-white hover:bg-[#741909]">
            <Plus size={18} strokeWidth={2.6} />
            {t("ახალი")}
          </Link>
        )}
      >
        {t("ათლეტები")}
      </PageTitle>
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {t(ERRORS[error] ?? ERRORS.fields)}
          {error === "exists" && existingGid ? ` (${existingGid}). ${t("თუ სხვა კლუბშია, გამოიყენეთ ტრანსფერი")}.` : ""}
        </p>
      )}

      <nav className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
        {STATUS_TABS.map((tx) => (
          <Link replace scroll={false}
            key={tx.key}
            href={tx.key ? `/portal/athletes?status=${tx.key}` : "/portal/athletes"}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              status === tx.key ? "bg-[#8B1E0F] text-white" : "border border-neutral-300 bg-white text-neutral-600 hover:border-[#8B1E0F] hover:text-[#8B1E0F]"
            }`}
          >
            {t(tx.label)}
            {counts[tx.key] ? <span className={`ml-1.5 tabular-nums ${status === tx.key ? "text-white/80" : "text-neutral-400"}`}>{counts[tx.key]}</span> : null}
          </Link>
        ))}
      </nav>

      <FilterBar
        values={f}
        clubs={clubs.map((c: { id: string; name: string; city: string }) => ({ value: c.id, label: `${c.name} · ${c.city}` }))}
        cities={cities}
        categories={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }))}
        showClub={!scope}
      />

      <ul className="mt-5 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {list.map((a: (typeof athletes)[number]) => (
          <li key={a.id} className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-neutral-50 sm:gap-4 sm:px-4">
            <Link href={`/portal/athletes/${a.id}`} aria-label={`${a.firstName} ${a.lastName}`} className="absolute inset-0" />
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-neutral-100">
              {a.photoUrl ? (
                <FadeImg fill src={a.photoUrl} alt="" loading="lazy" className="object-cover object-top" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[15px] font-bold text-neutral-400">
                  {(a.firstName[0] ?? "") + (a.lastName[0] ?? "")}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-bold text-neutral-900">{a.firstName} {a.lastName}</div>
              <div className="truncate text-[13px] text-neutral-500">
                {t(CATEGORY_LABELS[categoryFor(a.birthDate)])} · {scope ? a.gid : `${clubDisplay(a.clubMemberships[0]?.club) ?? "—"}${a.clubMemberships[0]?.club.city ? `, ${a.clubMemberships[0].club.city}` : ""}`}
              </div>
            </div>
            {(() => {
              const d = DOC_BADGE[docState(a)];
              const paired = a.asLeader.length + a.asFollower.length > 0;
              const pairText = paired ? t("წყვილშია") : t("სოლო");
              const PairIcon = paired ? HeartHandshake : User;
              return (
                <div className="hidden shrink-0 gap-1.5 md:flex">
                  <span title={d.text} aria-label={d.text} className={`flex h-8 w-8 items-center justify-center rounded-full ${d.cls}`}><d.Icon size={16} strokeWidth={2.2} /></span>
                  <span title={pairText} aria-label={pairText} className={`flex h-8 w-8 items-center justify-center rounded-full ${paired ? "bg-sky-50 text-sky-700" : "bg-neutral-100 text-neutral-500"}`}><PairIcon size={16} strokeWidth={2.2} /></span>
                </div>
              );
            })()}
            {STATUS_BADGE[a.status] && (
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_BADGE[a.status].cls}`}>
                {t(STATUS_BADGE[a.status].text)}
              </span>
            )}
            <span className="hidden shrink-0 rounded bg-neutral-100 px-2 py-1 font-mono text-[11px] font-bold tracking-wider text-neutral-600 sm:inline">{a.gid}</span>
            {(can(user, "ATHLETE_MANAGE_ALL") || (user.role === "CLUB_MANAGER" && can(user, "ATHLETE_MANAGE_OWN_CLUB"))) && (
              <div className="relative z-10 shrink-0">
                <QuickPhoto action={uploadAthletePhotoAction} id={a.id} back="/portal/athletes" current={a.photoUrl} />
              </div>
            )}
            {can(user, "ATHLETE_DELETE") && (
              <div className="relative z-10 shrink-0">
                <DeleteAthleteCardButton athleteId={a.id} />
              </div>
            )}
          </li>
        ))}
        {list.length === 0 && (
          <li className="py-12 text-center text-neutral-500">{t("ათლეტები არ მოიძებნა.")}</li>
        )}
      </ul>
      <p className="mt-4 text-xs text-neutral-400">
        {t("სულ:")} <span className="tabular-nums">{list.length}</span>{list.length !== athletes.length && <> / {athletes.length}</>} ·{" "}
        {fmtDate(new Date(), t.lang)}
      </p>
    </div>
  );
}
