import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Clock, MapPin, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { registrationIsOpen } from "@/lib/tournament";

export const dynamic = "force-dynamic";
export const metadata = { title: "ტურნირები · პანელი" };

const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ka-GE", { ...o, timeZone: "Asia/Tbilisi" }).format(d);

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
      <header className="flex items-center gap-3.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F] text-white shadow-sm">
          <Trophy size={22} />
        </span>
        <div>
          <h1 className="text-[24px] font-bold leading-tight text-neutral-900">ტურნირები</h1>
          <p className="text-[13px] text-neutral-500">კლუბის ათლეტების რეგისტრაცია</p>
        </div>
      </header>

      {comps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white/60 px-6 py-10 text-center">
          <Trophy size={28} className="mx-auto text-neutral-300" />
          <p className="mt-3 text-sm text-neutral-500">ამჟამად ტურნირი რეგისტრაციისთვის არ არის.</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {comps.map((c) => {
            const open = registrationIsOpen(c);
            return (
              <Link
                key={c.id}
                href={`/portal/tournaments/${c.id}`}
                className="group flex items-stretch gap-4 rounded-2xl border border-neutral-200 bg-white p-3.5 shadow-sm transition-all hover:border-[#8B1E0F]/40 hover:shadow-md active:scale-[0.99]"
              >
                <span className={`flex w-16 shrink-0 flex-col items-center justify-center rounded-xl py-2 ${open ? "bg-[#8B1E0F] text-white" : "bg-neutral-100 text-neutral-500"}`}>
                  <span className="text-[26px] font-black leading-none tabular-nums">{fmt(c.startDate, { day: "numeric" })}</span>
                  <span className="mt-1 text-[11px] font-semibold uppercase tracking-wide opacity-90">{fmt(c.startDate, { month: "short" })}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col justify-center">
                  <span className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${open ? "bg-green-100 text-green-800" : "bg-neutral-100 text-neutral-500"}`}>
                      {open ? "რეგისტრაცია ღიაა" : "დახურულია"}
                    </span>
                    {c._count.registrations > 0 && <span className="text-[12px] font-semibold text-green-700">✓ {c._count.registrations}</span>}
                  </span>
                  <span className="mt-1 block truncate text-[16px] font-bold leading-snug text-neutral-900">{c.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-neutral-500">
                    <span className="inline-flex items-center gap-1"><MapPin size={13} />{c.city}</span>
                    {c.registrationDeadline && <span className="inline-flex items-center gap-1"><Clock size={13} />ვადა {fmt(c.registrationDeadline, { day: "numeric", month: "long" })}</span>}
                  </span>
                </span>
                <ChevronRight size={20} className="shrink-0 self-center text-neutral-300 transition group-hover:text-[#8B1E0F]" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
