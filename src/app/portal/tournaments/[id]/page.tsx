import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { currencySign, eligible, genderOk, entryName, registrationIsOpen } from "@/lib/tournament";
import { registerEntries, removeEntry } from "../actions";
import { PeoplePicker, type Person } from "./PeoplePicker";
import { CategoryPicker } from "./CategoryPicker";

const dayLabel = (d: Date) => new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "long", timeZone: "UTC" }).format(d);

export const dynamic = "force-dynamic";

const ERR: Record<string, string> = {
  closed: "რეგისტრაცია დახურულია.",
  pick: "მონიშნეთ მინიმუმ ერთი კატეგორია.",
  who: "აირჩიეთ ათლეტი ან წყვილი.",
  pro: "Pro-Am კატეგორიისთვის მიუთითეთ პროფესიონალი პარტნიორი.",
  duo: "დუეტისთვის აირჩიეთ მეორე ათლეტი.",
  age: "მონიშნული კატეგორიები ასაკით არ ერგება.",
  locked: "ამ რეგისტრაციის წაშლა აღარ შეიძლება (ვადა გავიდა ან გადახდილია).",
};

export default async function ClubTournament({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ who?: string; ok?: string; error?: string }>;
}) {
  const user = await requireUser();
  if (user.role !== "CLUB_MANAGER" || !user.clubId) redirect("/portal/competitions");
  const clubId = user.clubId;
  const { id } = await params;
  const { who = "", ok, error } = await searchParams;

  const comp = await db.competition.findUnique({
    where: { id },
    include: { categories: { orderBy: [{ number: "asc" }, { createdAt: "asc" }] } },
  });
  if (!comp || comp.categories.length === 0) notFound();
  const year = comp.startDate.getUTCFullYear();
  const open = registrationIsOpen(comp);
  const cur = currencySign(comp.currency);

  const [memberships, couples, mine] = await Promise.all([
    db.clubMembership.findMany({
      where: { clubId, endDate: null, athlete: { isActive: true, status: "APPROVED" } },
      include: { athlete: true },
      orderBy: [{ athlete: { lastName: "asc" } }, { athlete: { firstName: "asc" } }],
    }),
    db.partnership.findMany({
      where: { endDate: null, OR: [{ clubId }, { secondClubId: clubId }] },
      include: { leader: true, follower: true },
      orderBy: { startDate: "desc" },
    }),
    db.compRegistration.findMany({
      where: { competitionId: id, clubId },
      include: { athlete: true, partner: true, category: true },
      orderBy: [{ category: { number: "asc" } }],
    }),
  ]);
  const athletes = memberships.map((m) => m.athlete);

  // Selected participant → eligible categories
  const [kind, wid] = who.split(":");
  const selA = kind === "A" ? athletes.find((a) => a.id === wid) : undefined;
  const selP = kind === "P" ? couples.find((p) => p.id === wid) : undefined;
  const selBirth = selA
    ? selA.birthDate.getUTCFullYear()
    : selP
      ? Math.min(selP.leader.birthDate.getUTCFullYear(), selP.follower.birthDate.getUTCFullYear())
      : null;
  const selAthleteId = selA?.id ?? selP?.leaderId;
  const already = new Set(mine.filter((r) => r.athleteId === selAthleteId).map((r) => r.categoryId));
  const options = selBirth == null
    ? []
    : comp.categories.filter((c) =>
        (selP ? c.format === "COUPLE" : c.format !== "COUPLE") &&
        // duo: the partner is picked below; age is re-checked on save with the older dancer
        (c.format === "DUO" ? true : eligible(selBirth, c, year)) &&
        (selA && c.format === "SOLO" ? genderOk(selA.gender, c) : true),
      );
  const selName = selA ? `${selA.firstName} ${selA.lastName}` : selP ? `${selP.leader.firstName} ${selP.leader.lastName} & ${selP.follower.firstName} ${selP.follower.lastName}` : "";

  const countFor = (athleteId: string, couple: boolean) =>
    mine.filter((r) => r.athleteId === athleteId && (couple ? r.category.format === "COUPLE" : r.category.format !== "COUPLE")).length;
  const people: Person[] = [
    ...couples.map((p) => ({
      key: `P:${p.id}`,
      kind: "couple" as const,
      name: `${p.leader.firstName} ${p.leader.lastName} & ${p.follower.firstName} ${p.follower.lastName}`,
      sub: `${p.leader.birthDate.getUTCFullYear()} / ${p.follower.birthDate.getUTCFullYear()}`,
      count: countFor(p.leaderId, true),
    })),
    ...athletes.map((a) => ({
      key: `A:${a.id}`,
      kind: "solo" as const,
      name: `${a.firstName} ${a.lastName}`,
      sub: `${a.birthDate.getUTCFullYear()} · ${a.gender === "FEMALE" ? "გოგონა" : "ბიჭი"}`,
      count: countFor(a.id, false),
    })),
  ];

  const byPerson = [...new Map(mine.map((r) => [`${r.athleteId}|${r.partnerId ?? ""}`, r])).keys()].map((key) => {
    const list = mine.filter((r) => `${r.athleteId}|${r.partnerId ?? ""}` === key);
    return { key, name: entryName({ athlete: list[0].athlete, partner: list[0].partner }), list };
  });

  const total = mine.reduce((s, r) => s + (r.fee ?? 0), 0);
  const paid = mine.filter((r) => r.paid).reduce((s, r) => s + (r.fee ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/portal/tournaments" className="text-sm text-neutral-500 hover:text-neutral-900">← ტურნირები</Link>
        <h1 className="mt-2 text-[24px] font-bold leading-tight text-neutral-900">{comp.name}</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {comp.city}{comp.venue ? ` · ${comp.venue}` : ""} · {fmtDate(comp.startDate)}
          {comp.registrationDeadline ? ` · რეგისტრაციის ვადა: ${fmtDate(comp.registrationDeadline)}` : ""}
        </p>
      </div>

      {ok && <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{ok === "removed" ? "რეგისტრაცია წაიშალა." : `დარეგისტრირდა ${ok} კატეგორიაში.`}</p>}
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{ERR[error] ?? "შეცდომა."}</p>}
      {!open && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">რეგისტრაცია ამჟამად დახურულია.</p>}

      {open && (
        <>
          <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#8B1E0F] text-xs font-bold text-white">1</span>
              <h2 className="font-semibold text-neutral-900">ვის არეგისტრირებთ?</h2>
            </div>
            <div className="mt-3">
              <PeoplePicker people={people} selected={who} />
            </div>
          </section>

          {selBirth != null && (
            <section id="cats" className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#8B1E0F] text-xs font-bold text-white">2</span>
                <h2 className="min-w-0 font-semibold text-neutral-900">კატეგორიები</h2>
              </div>
              <p className="mt-1 text-sm text-neutral-600">
                <b>{selName}</b> · {selP ? "უფროსი პარტნიორი" : "დაბადების წელი"} {selBirth}
              </p>
              <p className="text-xs text-neutral-400">ნაჩვენებია მხოლოდ ის კატეგორიები, რომლებშიც ასაკით შედის</p>
              {options.length === 0 ? (
                <p className="mt-4 rounded-xl bg-neutral-50 p-4 text-center text-sm text-neutral-500">ამ ასაკისთვის კატეგორია არ არის.</p>
              ) : (
                <form action={registerEntries} className="mt-4">
                  <input type="hidden" name="competitionId" value={comp.id} />
                  <input type="hidden" name="who" value={who} />
                  <CategoryPicker
                    cur={cur}
                    options={options.map((c) => ({
                      id: c.id,
                      number: c.number,
                      name: c.name,
                      group: c.group,
                      format: c.format,
                      fee: c.fee,
                      done: already.has(c.id),
                      meta: [c.dances, c.day ? dayLabel(c.day) : "", c.startTime ?? ""].filter(Boolean).join(" · "),
                    }))}
                    duoPartners={athletes.filter((a) => a.id !== selA?.id).map((a) => ({ id: a.id, name: `${a.lastName} ${a.firstName} · ${a.birthDate.getUTCFullYear()}` }))}
                  />
                </form>
              )}
            </section>
          )}
        </>
      )}

      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-lg font-bold text-neutral-900">კლუბის რეგისტრაციები <span className="text-neutral-400">({mine.length})</span></h2>
          <div className="text-sm">
            <span className="text-neutral-500">ჯამი: </span><b className="tabular-nums">{total}{cur}</b>
            {paid > 0 && <span className="text-neutral-500"> · გადახდილი: <b className="tabular-nums text-green-700">{paid}{cur}</b></span>}
          </div>
        </div>
        {mine.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">ჯერ რეგისტრაცია არ არის.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {byPerson.map(({ key, name, list }) => (
              <div key={key} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <div className="flex items-center justify-between gap-3 border-b border-neutral-100 bg-neutral-50 px-4 py-2.5">
                  <span className="min-w-0 text-sm font-semibold text-neutral-900">{name}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{list.reduce((s, r) => s + (r.fee ?? 0), 0)}{cur}</span>
                </div>
                <div className="divide-y divide-neutral-100">
                  {list.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1 text-sm text-neutral-800">
                        <span className="text-neutral-400">{r.category.number}.</span> {r.category.name}
                        {r.proName && <span className="text-neutral-500"> · {r.proName}</span>}
                      </div>
                      <span className="shrink-0 text-sm tabular-nums text-neutral-600">{r.fee != null ? `${r.fee}${cur}` : ""}</span>
                      {r.paid ? (
                        <span className="shrink-0 text-[11px] font-semibold text-green-700">გადახდილი</span>
                      ) : open ? (
                        <form action={removeEntry} className="shrink-0">
                          <input type="hidden" name="regId" value={r.id} />
                          <button aria-label="წაშლა" className="rounded-lg px-2 py-1 text-xs text-red-700 hover:bg-red-50">წაშლა</button>
                        </form>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
