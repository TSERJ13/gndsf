import Link from "next/link";
import { CreditCard } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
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
  searchParams: Promise<{ status?: string }>;
}) {
  const t = await getT();
  await requireRole(["SUPER_ADMIN", "VICE_PRESIDENT", "PRESIDENT"]);
  const { status } = await searchParams;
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
  const count = (k: string) => counts.find((c: { status: string; _count: { _all: number } }) => c.status === k)?._count._all ?? 0;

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
      <header className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
          <CreditCard size={22} />
        </span>
        <div>
          <h1 className="text-[24px] font-bold leading-tight text-neutral-900">{t("E-Card განაცხადები")}</h1>
          <p className="text-[13px] text-neutral-500">{t("დამტკიცებისას ათლეტს ენიჭება GID და E-Card.")}</p>
        </div>
      </header>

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

      <ECardList rows={rows} tab={tab} />
    </div>
  );
}
