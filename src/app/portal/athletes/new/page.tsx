import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
import AthleteForm from "../AthleteForm";
import { getT } from "@/lib/i18n/server";
import BackLink from "@/components/portal/BackLink";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ახალი ათლეტი · პორტალი") };
}

export default async function NewAthlete() {
  const t = await getT();
  const user = await requireUser();
  const canAny = can(user, "ATHLETE_MANAGE_ALL");
  const canOwnClub = can(user, "ATHLETE_MANAGE_OWN_CLUB");
  if (!canAny && !canOwnClub) redirect("/portal/athletes");

  const scope = clubScope(user);
  const [clubs, own] = await Promise.all([
    canAny ? db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : Promise.resolve(undefined),
    !canAny && scope ? db.club.findUnique({ where: { id: scope.clubId }, select: { name: true } }) : Promise.resolve(null),
  ]);

  return (
    <div>
      <BackLink href="/portal/athletes" label="ათლეტები" />
      <div className="mb-4 flex items-center gap-3">
        <Link
          href="/portal/athletes"
          aria-label={t("ათლეტები")}
          title={t("ათლეტები")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700 transition-colors hover:border-[#8B1E0F] hover:text-[#8B1E0F]"
        >
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-[22px] font-bold leading-tight text-neutral-900">{t("ახალი ათლეტი")}</h1>
      </div>
      <AthleteForm clubs={clubs} clubName={own?.name} autoApprove={can(user, "ATHLETE_APPROVE")} />
    </div>
  );
}
