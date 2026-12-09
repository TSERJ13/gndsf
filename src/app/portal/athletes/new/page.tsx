import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
import AthleteForm from "../AthleteForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "ახალი ათლეტი · პორტალი" };

export default async function NewAthlete() {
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
      <div className="mb-3 flex items-baseline gap-3">
        <Link href="/portal/athletes" className="text-[13px] font-medium text-neutral-500 hover:text-[#8B1E0F]">← ათლეტები</Link>
        <h1 className="text-[20px] font-bold leading-tight text-neutral-900">ახალი ათლეტი</h1>
      </div>
      <AthleteForm clubs={clubs} clubName={own?.name} autoApprove={can(user, "ATHLETE_APPROVE")} />
    </div>
  );
}
