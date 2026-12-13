import PageTitle from "@/components/portal/PageTitle";
import { User } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, clubScope, REGISTRY_ADMINS } from "@/lib/rbac";
import { AthletePhoto } from "@/components/Photo";

export const dynamic = "force-dynamic";
export const metadata = { title: "სოლო · პორტალი" };

// Solo dancers = approved girls with no active partner. Boys dance in couples
// only, so a boy without a partner is listed separately as "to be paired".
export default async function SoloPage() {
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
    include: { clubMemberships: { where: { endDate: null }, include: { club: { select: { name: true } } }, take: 1 } },
  });
  const athletes = all.filter((a) => a.gender === "FEMALE");
  const boys = all.filter((a) => a.gender !== "FEMALE");
  const card = (a: (typeof all)[number]) => (
    <li key={a.id}>
      <Link
        href={`/portal/athletes/${a.id}`}
        className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 transition-colors hover:border-[#8B1E0F] active:bg-neutral-50"
      >
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
          <AthletePhoto athlete={a} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-bold text-neutral-900">{a.firstName} {a.lastName}</div>
          <div className="truncate text-[12px] text-neutral-500">
            {scope ? a.gid : a.clubMemberships[0]?.club.name ?? a.gid}
          </div>
        </div>
        <span className="text-[20px] text-neutral-400">›</span>
      </Link>
    </li>
  );

  return (
    <div className="space-y-5">
      <header>
        <PageTitle icon={User}>სოლო</PageTitle>
        <p className="mt-1 text-[14px] text-neutral-500">გოგონები, რომლებსაც ამჟამად წყვილი არ ჰყავთ.</p>
      </header>

      {athletes.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center text-[15px] text-neutral-500">
          სოლო გოგონა არ არის.
        </div>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {athletes.map(card)}
        </ul>
      )}

      {boys.length > 0 && (
        <section>
          <h2 className="text-[15px] font-bold text-neutral-900">დასაწყვილებელი ბიჭები <span className="text-neutral-400">({boys.length})</span></h2>
          <p className="mt-0.5 text-[13px] text-neutral-500">ბიჭები მხოლოდ წყვილში ცეკვავენ — ტურნირზე რეგისტრაციამდე დააწყვილეთ.</p>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{boys.map(card)}</ul>
        </section>
      )}

      <Link
        href="/portal/partnerships"
        className="inline-flex h-12 items-center rounded-xl border border-[#8B1E0F] px-5 text-[15px] font-bold text-[#8B1E0F] active:bg-[#8B1E0F]/5"
      >
        წყვილის შექმნა
      </Link>
    </div>
  );
}
