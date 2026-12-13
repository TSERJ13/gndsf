import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { registrationIsOpen } from "@/lib/tournament";

export const dynamic = "force-dynamic";

export default async function ClubTournaments() {
  const user = await requireUser();
  if (user.role !== "CLUB_MANAGER" || !user.clubId) redirect("/portal/competitions");
  const since = new Date(Date.now() - 2 * 86400_000);
  const comps = await db.competition.findMany({
    where: { categories: { some: {} }, startDate: { gte: since } },
    orderBy: { startDate: "asc" },
    include: { _count: { select: { registrations: { where: { clubId: user.clubId } } } } },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[24px] font-bold leading-tight text-neutral-900">ტურნირები</h1>
        <p className="mt-1 text-sm text-neutral-500">თქვენი კლუბის ათლეტების რეგისტრაცია ტურნირებზე</p>
      </div>
      {comps.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">ამჟამად ტურნირი რეგისტრაციისთვის არ არის.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {comps.map((c) => {
            const open = registrationIsOpen(c);
            return (
              <Link key={c.id} href={`/portal/tournaments/${c.id}`} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-[#8B1E0F]/40">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-neutral-900">{c.name}</div>
                    <div className="mt-0.5 text-sm text-neutral-500">{c.city} · {fmtDate(c.startDate)}</div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${open ? "bg-green-100 text-green-800" : "bg-neutral-100 text-neutral-500"}`}>{open ? "ღიაა" : "დახურულია"}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-neutral-500">
                    {c.registrationDeadline ? `ვადა: ${fmtDate(c.registrationDeadline)}` : ""}
                  </span>
                  <span className="font-medium text-[#8B1E0F]">{c._count.registrations ? `${c._count.registrations} რეგისტრაცია →` : "რეგისტრაცია →"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
