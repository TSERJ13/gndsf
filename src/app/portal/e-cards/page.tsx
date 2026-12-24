import PageTitle from "@/components/portal/PageTitle";
import Link from "next/link";
import { ChevronRight, CreditCard } from "lucide-react";
import ListFilter from "@/components/portal/ListFilter";
import { fmtDate } from "@/lib/labels";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { resolveStoredFile } from "@/lib/storage";
import ECardList, { type ECardRow } from "./ECardList";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("E-Cards · პანელი") };
}

const TABS = [
  { key: "PENDING", label: "განსახილველი" },
  { key: "APPROVED", label: "მინიჭებული" },
  { key: "REJECTED", label: "უარყოფილი" },
] as const;

export default async function ECardsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; club?: string }>;
}) {
  const t = await getT();
  await requireCap("ECARD_REVIEW");
  const { status, q: qRaw = "", club: clubQ = "" } = await searchParams;
  const q = qRaw.trim();
  const tab = TABS.find((tx) => tx.key === status)?.key ?? "PENDING";

  const [counts, regs] = await Promise.all([
    db.athleteRegistration.groupBy({ by: ["status"], _count: { _all: true } }),
    db.athleteRegistration.findMany({
      where: { status: tab },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { club: true },
    }),
  ]);
  // Every approved athlete holds an E-Card (GID) — also those registered by studios or the federation directly.
  const [cardCount, holders, clubs] = await Promise.all([
    db.athlete.count({ where: { status: "APPROVED", isActive: true } }),
    tab === "APPROVED"
      ? db.athlete.findMany({
          where: {
            status: "APPROVED",
            isActive: true,
            ...(clubQ ? { clubMemberships: { some: { clubId: clubQ, endDate: null } } } : {}),
            ...(q
              ? { AND: q.split(/\s+/).map((w) => ({ OR: [{ firstName: { contains: w, mode: "insensitive" as const } }, { lastName: { contains: w, mode: "insensitive" as const } }, { firstNameEn: { contains: w, mode: "insensitive" as const } }, { lastNameEn: { contains: w, mode: "insensitive" as const } }, { gid: { contains: w, mode: "insensitive" as const } }, { personalNumber: { contains: w } }] })) }
              : {}),
          },
          include: { clubMemberships: { where: { endDate: null }, include: { club: { select: { name: true, nameEn: true, nameLang: true } } }, take: 1 } },
          orderBy: [{ reviewedAt: { sort: "desc", nulls: "last" } }, { lastName: "asc" }],
          take: 300,
        })
      : Promise.resolve([]),
    tab === "APPROVED" ? db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, nameEn: true, nameLang: true } }) : Promise.resolve([]),
  ]);
  const count = (k: string) => k === "APPROVED" ? cardCount : counts.find((c: { status: string; _count: { _all: number } }) => c.status === k)?._count._all ?? 0;

  // Approved cards: show which GID was assigned (athlete matched by personal number).
  const athletes =
    tab === "APPROVED" && regs.length
      ? await db.athlete.findMany({
          where: { personalNumber: { in: regs.map((r: { personalNumber: string }) => r.personalNumber) } },
          select: { id: true, gid: true, personalNumber: true },
        })
      : [];

  const rows: ECardRow[] = await Promise.all(
    regs.map(async (r: (typeof regs)[number]) => {
      const photo = await resolveStoredFile(r.profilePictureUrl).catch(() => null);
      const a = athletes.find((x: { personalNumber: string | null }) => x.personalNumber === r.personalNumber);
      return {
        id: r.id,
        status: r.status,
        name: `${r.firstName} ${r.lastName}`,
        email: r.email,
        personalNumber: r.personalNumber,
        minor: r.isParentConsentRequired,
        club: clubDisplay(r.club) ?? null,
        createdAt: r.createdAt.toISOString(),
        photoUrl: photo && !photo.isPdf ? photo.url : null,
        gid: a?.gid ?? null,
        athleteId: a?.id ?? null,
      };
    }),
  );

  return (
    <div className="space-y-5">
      <PageTitle icon={CreditCard} subtitle={t("დამტკიცებისას ათლეტს ენიჭება GID და E-Card.")}>{t("E-Card განაცხადები")}</PageTitle>

      <nav className="flex flex-wrap gap-2">
        {TABS.map((tx) => (
          <Link replace scroll={false}
            key={tx.key}
            href={`/portal/e-cards?status=${tx.key}`}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[13px] font-semibold transition-colors ${
              tab === tx.key
                ? "border-[#8B1E0F] bg-[#8B1E0F] text-white"
                : "border-neutral-200 bg-white text-neutral-700 hover:border-[#8B1E0F]/40"
            }`}
          >
            {t(tx.label)}
            <span className={`rounded-full px-2 text-[11px] ${tab === tx.key ? "bg-white/20" : "bg-neutral-100 text-neutral-600"}`}>
              {count(tx.key)}
            </span>
          </Link>
        ))}
      </nav>

      {tab === "APPROVED" ? (
        <>
          <ListFilter placeholder={t("ძებნა: სახელი, GID, პირადი ნომერი…")} clubs={clubs.map((c) => ({ value: c.id, label: clubDisplay(c) ?? c.name }))} />
          <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            {holders.map((a) => (
              <li key={a.id}>
                <Link href={`/portal/athletes/${a.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-neutral-50">
                  {a.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.photoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover object-top" />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[13px] font-bold text-neutral-500">{a.firstName[0]}{a.lastName[0]}</span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{a.firstName} {a.lastName}</span>
                    <span className="block truncate text-[12.5px] text-neutral-500">{clubDisplay(a.clubMemberships[0]?.club) ?? "—"}{a.reviewedAt ? ` · ${fmtDate(a.reviewedAt, t.lang)}` : ""}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-green-50 px-2.5 py-0.5 font-mono text-[11.5px] font-bold text-green-800">{a.gid}</span>
                  <ChevronRight size={16} className="shrink-0 text-neutral-300" />
                </Link>
              </li>
            ))}
            {holders.length === 0 && <li className="px-4 py-10 text-center text-[14px] text-neutral-500">{q || clubQ ? t("ვერაფერი მოიძებნა") : t("მინიჭებული E-Card ჯერ არ არის.")}</li>}
          </ul>
        </>
      ) : (
        <ECardList rows={rows} tab={tab} />
      )}
    </div>
  );
}
