import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { FORMAT_LABEL, GENDER_LABEL, currencySign, eligible, genderOk, entryName, registrationIsOpen, yearsLabel } from "@/lib/tournament";
import { registerEntries, removeEntry } from "../actions";
import { AutoSubmitSelect } from "./AutoSubmitSelect";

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
  const hasPro = options.some((c) => c.format === "PROAM");
  const hasDuo = options.some((c) => c.format === "DUO");

  const total = mine.reduce((s, r) => s + (r.fee ?? 0), 0);
  const paid = mine.filter((r) => r.paid).reduce((s, r) => s + (r.fee ?? 0), 0);
  const input = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#8B1E0F]";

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
        <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:p-5">
          <h2 className="font-semibold text-neutral-900">ახალი რეგისტრაცია</h2>
          <form method="get" className="mt-3">
            <label className="block text-xs font-medium text-neutral-500">ათლეტი ან წყვილი</label>
            <AutoSubmitSelect name="who" defaultValue={who} className={`${input} mt-1`}>
              <option value="">— აირჩიეთ —</option>
              {couples.length > 0 && (
                <optgroup label="წყვილები">
                  {couples.map((p) => (
                    <option key={p.id} value={`P:${p.id}`}>{p.leader.firstName} {p.leader.lastName} & {p.follower.firstName} {p.follower.lastName}</option>
                  ))}
                </optgroup>
              )}
              <optgroup label="ათლეტები (სოლო, Pro-Am, დუეტი)">
                {athletes.map((a) => (
                  <option key={a.id} value={`A:${a.id}`}>{a.lastName} {a.firstName} · {a.birthDate.getUTCFullYear()}</option>
                ))}
              </optgroup>
            </AutoSubmitSelect>
            <noscript><button className="mt-2 rounded-lg border px-3 py-1.5 text-sm">არჩევა</button></noscript>
          </form>

          {selBirth != null && (
            <form action={registerEntries} className="mt-4 border-t border-neutral-100 pt-4">
              <input type="hidden" name="competitionId" value={comp.id} />
              <input type="hidden" name="who" value={who} />
              <p className="text-xs text-neutral-500">
                {selP ? "წყვილის ასაკს უფროსი პარტნიორი განსაზღვრავს" : "დაბადების წელი"}: <b className="text-neutral-800">{selBirth}</b> · ნაჩვენებია მხოლოდ შესაბამისი კატეგორიები
              </p>
              {options.length === 0 ? (
                <p className="mt-3 text-sm text-neutral-500">ამ ასაკისთვის კატეგორია არ არის.</p>
              ) : (
                <div className="mt-3 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                  {options.map((c) => {
                    const done = already.has(c.id);
                    return (
                      <label key={c.id} className={`flex items-start gap-3 px-3 py-2.5 ${done ? "bg-green-50/60" : "hover:bg-neutral-50"}`}>
                        <input type="checkbox" name="cat" value={c.id} disabled={done} defaultChecked={done} className="mt-0.5 h-5 w-5 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-neutral-900"><span className="text-neutral-400">{c.number}.</span> {c.name}</span>
                          <span className="block text-xs text-neutral-500">{c.group} · {FORMAT_LABEL[c.format]}{c.gender ? ` · ${GENDER_LABEL[c.gender]}` : ""} · {yearsLabel(c.minAge, c.maxAge, year)}{c.dances ? ` · ${c.dances}` : ""}{done ? " · უკვე დარეგისტრირებულია" : ""}</span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">{c.fee != null ? `${c.fee}${cur}` : ""}</span>
                      </label>
                    );
                  })}
                </div>
              )}
              {hasPro && (
                <div className="mt-3">
                  <label className="block text-xs font-medium text-neutral-500">Pro-Am — პროფესიონალი პარტნიორი (თუ Pro-Am-ს მონიშნავთ)</label>
                  <input name="proName" placeholder="სახელი გვარი" className={`${input} mt-1`} />
                </div>
              )}
              {hasDuo && (
                <div className="mt-3">
                  <label className="block text-xs font-medium text-neutral-500">დუეტის მეორე ათლეტი (თუ დუეტს მონიშნავთ)</label>
                  <select name="duoPartner" className={`${input} mt-1`} defaultValue="">
                    <option value="">—</option>
                    {athletes.filter((a) => a.id !== selA?.id).map((a) => <option key={a.id} value={a.id}>{a.lastName} {a.firstName} · {a.birthDate.getUTCFullYear()}</option>)}
                  </select>
                </div>
              )}
              {options.some((c) => !already.has(c.id)) && (
                <button className="mt-4 w-full rounded-xl bg-[#8B1E0F] px-4 py-3 text-sm font-semibold text-white hover:bg-[#741909] md:w-auto">რეგისტრაცია</button>
              )}
            </form>
          )}
        </section>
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
          <div className="mt-3 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            {mine.map((r) => (
              <div key={r.id} className="flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-neutral-900">{entryName(r)}</div>
                  <div className="text-xs text-neutral-500"><span className="text-neutral-400">{r.category.number}.</span> {r.category.name}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-sm font-semibold tabular-nums">{r.fee != null ? `${r.fee}${cur}` : "—"}</div>
                  {r.paid ? (
                    <div className="text-[11px] font-medium text-green-700">გადახდილი</div>
                  ) : open ? (
                    <form action={removeEntry}>
                      <input type="hidden" name="regId" value={r.id} />
                      <button className="text-[11px] text-red-700 underline">წაშლა</button>
                    </form>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
