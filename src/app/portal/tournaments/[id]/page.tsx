import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { collectedOf, currencySign, eligible, genderOk, entryName, registrationIsOpen } from "@/lib/tournament";
import { loadClubTournament } from "@/lib/clubTournament";
import { toCardData } from "@/lib/clubCard";
import { TournamentSchedule } from "@/components/portal/ClubTournamentCard";
import { registerEntries, removeEntry, toggleCollected } from "../actions";
import { Banknote, CalendarDays, Check, Wallet, FileSpreadsheet, FileText, ChevronLeft, CircleAlert, CircleCheck, ClipboardList, Clock, ListChecks, MapPin, Trash2, UsersRound } from "lucide-react";
import { PeoplePicker, type Person } from "./PeoplePicker";
import { CategoryPicker } from "./CategoryPicker";

function StepTitle({ n, icon, title }: { n: number; icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]">{icon}</span>
      <div>
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B1E0F]">ნაბიჯი {n}</div>
        <h2 className="text-[16px] font-bold leading-tight text-neutral-900">{title}</h2>
      </div>
    </div>
  );
}

function Avatar({ name, photos = [] }: { name: string; photos?: (string | null | undefined)[] }) {
  const parts = name.split(" - ").slice(0, 2);
  return (
    <span className="flex shrink-0 -space-x-2">
      {parts.map((p, i) =>
        photos[i] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={photos[i]!} alt="" className="h-10 w-10 rounded-full object-cover ring-2 ring-white" />
        ) : (
          <span key={i} className={`flex h-10 w-10 items-center justify-center rounded-full text-[13px] font-bold ring-2 ring-white ${i ? "bg-[#c49a5b] text-white" : "bg-[#8B1E0F] text-white"}`}>
            {p.trim().charAt(0)}
          </span>
        ),
      )}
    </span>
  );
}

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
  searchParams: Promise<{ who?: string; ok?: string; error?: string; tab?: string }>;
}) {
  const user = await requireUser();
  if (user.role !== "CLUB_MANAGER" || !user.clubId) redirect("/portal/competitions");
  const clubId = user.clubId;
  const { id } = await params;
  const { who = "", ok, error, tab: tabParam } = await searchParams;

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
  const selA = kind === "A" ? athletes.find((a) => a.id === wid && a.gender === "FEMALE") : undefined;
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
  // Solo is for girls only; a boy can only dance in a couple, so a boy
  // without a partner is listed under couples but cannot be picked yet.
  const paired = new Set(couples.flatMap((p) => [p.leaderId, p.followerId]));
  const people: Person[] = [
    ...couples.map((p) => ({
      key: `P:${p.id}`,
      kind: "couple" as const,
      name: `${p.leader.firstName} ${p.leader.lastName} & ${p.follower.firstName} ${p.follower.lastName}`,
      sub: `${p.leader.birthDate.getUTCFullYear()} / ${p.follower.birthDate.getUTCFullYear()}`,
      photos: p.photoUrl ? [p.photoUrl] : [p.leader.photoUrl, p.follower.photoUrl],
      count: countFor(p.leaderId, true),
    })),
    ...athletes
      .filter((a) => a.gender === "MALE" && !paired.has(a.id))
      .map((a) => ({
        key: `X:${a.id}`,
        kind: "couple" as const,
        name: `${a.firstName} ${a.lastName}`,
        sub: `${a.birthDate.getUTCFullYear()} · დასაწყვილებელი`,
        photos: [a.photoUrl],
        count: 0,
        disabled: true,
      })),
    ...athletes
      .filter((a) => a.gender === "FEMALE")
      .map((a) => ({
        key: `A:${a.id}`,
        kind: "solo" as const,
        name: `${a.firstName} ${a.lastName}`,
        sub: `${a.birthDate.getUTCFullYear()}`,
        photos: [a.photoUrl],
        count: countFor(a.id, false),
      })),
  ];

  const byPerson = [...new Map(mine.map((r) => [`${r.athleteId}|${r.partnerId ?? ""}`, r])).keys()].map((key) => {
    const list = mine.filter((r) => `${r.athleteId}|${r.partnerId ?? ""}` === key);
    return { key, athleteId: list[0].athleteId ?? "", partnerId: list[0].partnerId ?? "", name: entryName({ athlete: list[0].athlete, partner: list[0].partner }), photos: [list[0].athlete?.photoUrl, list[0].partner?.photoUrl], list };
  });

  const total = mine.reduce((s, r) => s + (r.fee ?? 0), 0);
  const collected = mine.reduce((s, r) => s + collectedOf(r), 0);
  const cardData = mine.length ? await loadClubTournament(id, clubId, "https://gndsf.ge").then((x) => (x ? toCardData(x) : null)) : null;
  const hasResults = !!cardData?.results.length;
  const TABS = [
    ...(open ? [{ key: "reg", label: "დამატება" }] : []),
    { key: "money", label: "თანხები" },
    { key: "schedule", label: "გრაფიკი" },
    ...(hasResults ? [{ key: "results", label: "შედეგები" }] : []),
  ];
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam! : who ? "reg" : open && !mine.length ? "reg" : hasResults ? "results" : open ? "reg" : "money";
  const payments = await db.compPayment.findMany({ where: { competitionId: id, clubId }, orderBy: { paidAt: "asc" } });
  const handed = payments.reduce((s, p) => s + p.amount, 0);
  const fmtShort = (d: Date) => new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "short", timeZone: "Asia/Tbilisi" }).format(d);

  return (
    <div className="space-y-6">
      <Link href="/portal/tournaments" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-900"><ChevronLeft size={16} />ტურნირები</Link>

      <header className="relative -mt-3 overflow-hidden rounded-3xl bg-gradient-to-br from-[#8B1E0F] via-[#6e160b] to-[#3a0b05] p-5 text-white shadow-lg md:p-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-20 right-20 h-40 w-40 rounded-full bg-white/[0.04]" />
        <div className="relative">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${open ? "bg-green-400/20 text-green-100" : "bg-white/15 text-white/80"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${open ? "bg-green-300" : "bg-white/60"}`} />
            {open ? "რეგისტრაცია ღიაა" : "რეგისტრაცია დახურულია"}
          </span>
          <h1 className="mt-3 text-[24px] font-bold leading-tight md:text-[30px]">{comp.name}</h1>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-white/80">
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />{fmtDate(comp.startDate)}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{comp.city}{comp.venue ? ` · ${comp.venue}` : ""}</span>
            {comp.registrationDeadline && <span className="inline-flex items-center gap-1.5"><Clock size={14} />ვადა: {fmtDate(comp.registrationDeadline)}</span>}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              ["რეგისტრაცია", String(mine.length)],
              ["ჯამი", `${total}${cur}`],
              ["შეგროვებული", `${collected}${cur}`],
            ].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur-sm">
                <div className="text-[18px] font-bold leading-none tabular-nums">{v}</div>
                <div className="mt-1 text-[11px] text-white/70">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </header>

      {ok && <p className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800"><CircleCheck size={18} className="shrink-0" />{ok === "removed" ? "რეგისტრაცია წაიშალა." : `დარეგისტრირდა ${ok} კატეგორიაში.`}</p>}
      {error && <p className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><CircleAlert size={18} className="shrink-0" />{ERR[error] ?? "შეცდომა."}</p>}

      <nav className="sticky top-2 z-20 flex gap-1 rounded-2xl border border-neutral-200 bg-white/95 p-1 shadow-sm backdrop-blur">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/portal/tournaments/${comp.id}?tab=${t.key}`}
            scroll={false}
            className={`min-w-0 flex-1 truncate rounded-xl px-2 py-2.5 text-center text-[13px] md:text-[14px] ${tab === t.key ? "bg-[#8B1E0F] font-bold text-white shadow-sm" : "font-semibold text-neutral-600 hover:bg-neutral-50"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "reg" && open && (
        <>
          <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:p-5">
            <StepTitle n={1} icon={<UsersRound size={18} />} title="ვის არეგისტრირებთ?" />
            <div className="mt-3">
              <PeoplePicker people={people} selected={who} />
            </div>
          </section>

          {selBirth != null && (
            <section id="cats" className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:p-5">
              <StepTitle n={2} icon={<ListChecks size={18} />} title="კატეგორიები" />
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-neutral-50 px-3 py-2.5">
                <Avatar name={selName} photos={selA ? [selA.photoUrl] : selP ? [selP.leader.photoUrl, selP.follower.photoUrl] : []} />
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-semibold text-neutral-900">{selName}</div>
                  <div className="text-xs text-neutral-500">{selP ? "უფროსი პარტნიორი" : "დაბადების წელი"} {selBirth} · მხოლოდ შესაბამისი კატეგორიები</div>
                </div>
              </div>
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

      {tab === "money" && mine.length > 0 && (
        <section id="money" className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:p-5">
          <h2 className="flex items-center gap-2 text-[16px] font-bold text-neutral-900"><Wallet size={19} className="text-[#8B1E0F]" />თანხები</h2>
          <div className="mt-3">
            <div className="flex justify-between text-xs text-neutral-500">
              <span>შეგროვებული ათლეტებისგან</span>
              <span className="tabular-nums"><b className="text-neutral-900">{collected}</b> / {total}{cur}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-neutral-100">
              <div className="h-full rounded-full bg-green-600 transition-all" style={{ width: `${total ? Math.round((collected / total) * 100) : 0}%` }} />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              ["ჯამი", total, "text-neutral-900"],
              ["ორგანიზატორს გადაეცა", handed, "text-green-700"],
              ["გადასაცემი", total - handed, total - handed > 0 ? "text-[#8B1E0F]" : "text-neutral-400"],
            ].map(([l, v, cls]) => (
              <div key={String(l)} className="rounded-xl bg-neutral-50 px-2 py-2.5">
                <div className={`text-[17px] font-bold tabular-nums ${cls}`}>{v}{cur}</div>
                <div className="mt-0.5 text-[11px] leading-tight text-neutral-500">{l}</div>
              </div>
            ))}
          </div>
          {payments.length > 0 && (
            <div className="mt-3 divide-y divide-neutral-100 rounded-xl border border-neutral-100">
              {payments.map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <Banknote size={16} className="shrink-0 text-green-700" />
                  <span className="flex-1 text-neutral-700">{fmtShort(p.paidAt)} · {p.method === "TRANSFER" ? "გადარიცხვა" : "ნაღდი"}{p.note ? ` · ${p.note}` : ""}</span>
                  <b className="tabular-nums">{p.amount}{cur}</b>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-[11px] text-neutral-400">ქვემოთ თითოეულ ათლეტზე მონიშნეთ „მოიტანა“, როცა თანხას მოგიტანენ. ორგანიზატორისთვის გადაცემულ თანხას ორგანიზატორი ჩაწერს.</p>
        </section>
      )}

      {tab === "money" && (
      <section>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-neutral-900"><ClipboardList size={20} className="text-[#8B1E0F]" />კლუბის რეგისტრაციები <span className="text-neutral-400">({mine.length})</span></h2>
          {mine.length > 0 && (
            <div className="flex gap-2">
              <a href={`/portal/competitions/${comp.id}/report?inline=1`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#8B1E0F] shadow-sm"><FileText size={15} />PDF</a>
              <a href={`/portal/competitions/${comp.id}/report?format=xlsx`} className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm"><FileSpreadsheet size={15} />Excel</a>
            </div>
          )}
        </div>
        {mine.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-neutral-300 bg-white/60 px-6 py-8 text-center">
            <ClipboardList size={26} className="mx-auto text-neutral-300" />
            <p className="mt-2 text-sm text-neutral-500">ჯერ რეგისტრაცია არ არის.</p>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {byPerson.map(({ key, athleteId, partnerId, name, photos, list }) => {
              const first = list[0];
              const partner = first.partner;
              const sum = list.reduce((s, r) => s + (r.fee ?? 0), 0);
              const sides = partner
                ? [
                    { key: "athlete", name: first.athlete ? first.athlete.firstName : name, done: list.every((r) => r.paid), amount: sum / 2 },
                    { key: "partner", name: partner.firstName, done: list.every((r) => r.partnerPaid), amount: sum / 2 },
                  ]
                : [{ key: "athlete", name: "თანხა", done: list.every((r) => r.paid), amount: sum }];
              const all = sides.every((x) => x.done);
              return (
              <div key={key} className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${all ? "border-green-200" : "border-neutral-200"}`}>
                <div className="flex items-center gap-3 border-b border-neutral-100 px-4 py-3">
                  <Avatar name={name} photos={photos} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold leading-snug text-neutral-900">{name}</span>
                    <span className="block text-xs text-neutral-500">{list.length} კატეგორია · <b className="tabular-nums text-neutral-800">{list.reduce((s, r) => s + (r.fee ?? 0), 0)}{cur}</b></span>
                  </span>
                </div>
                <div className={`grid gap-2 border-b border-neutral-100 px-4 py-3 ${partner ? "grid-cols-2" : "grid-cols-1"}`}>
                  {sides.map((side) => (
                    <form key={side.key} action={toggleCollected}>
                      <input type="hidden" name="competitionId" value={comp.id} />
                      <input type="hidden" name="athleteId" value={athleteId} />
                      <input type="hidden" name="partnerId" value={partnerId} />
                      <input type="hidden" name="side" value={side.key} />
                      <input type="hidden" name="paid" value={side.done ? "0" : "1"} />
                      <button
                        aria-pressed={side.done}
                        className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition active:scale-[0.99] ${side.done ? "border-green-600 bg-green-50" : "border-neutral-200 bg-white"}`}
                      >
                        <span className={`relative h-6 w-10 shrink-0 rounded-full transition ${side.done ? "bg-green-600" : "bg-neutral-300"}`}>
                          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${side.done ? "left-[18px]" : "left-0.5"}`} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold text-neutral-900">{side.name}</span>
                          <span className={`block text-[11.5px] tabular-nums ${side.done ? "font-semibold text-green-700" : "text-neutral-500"}`}>{side.done ? "მოიტანა" : "არ მოუტანია"} · {side.amount}{cur}</span>
                        </span>
                      </button>
                    </form>
                  ))}
                </div>
                <div className="divide-y divide-neutral-100">
                  {list.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1 text-sm text-neutral-800">
                        <span className="text-neutral-400">{r.category.number}.</span> {r.category.name}
                        {r.proName && <span className="text-neutral-500"> · {r.proName}</span>}
                      </div>
                      <span className="shrink-0 text-sm tabular-nums text-neutral-600">{r.fee != null ? `${r.fee}${cur}` : ""}</span>
                      {open ? (
                        <form action={removeEntry} className="shrink-0">
                          <input type="hidden" name="regId" value={r.id} />
                          <button aria-label="წაშლა" className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-red-50 hover:text-red-700"><Trash2 size={16} /></button>
                        </form>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {tab === "schedule" && (cardData ? <TournamentSchedule d={cardData} /> : <p className="rounded-2xl border border-dashed border-neutral-300 bg-white/60 p-8 text-center text-sm text-neutral-500">ჯერ რეგისტრაცია არ არის.</p>)}

      {tab === "results" && cardData && (
        <section className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {cardData.results.map((r) => (
            <div key={r.id} className="flex items-center gap-3 px-4 py-3">
              <span className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-1 text-[13px] font-bold tabular-nums ${r.place === "1" ? "bg-[#d4a017] text-white" : r.place === "2" ? "bg-[#a7a9ac] text-white" : r.place === "3" ? "bg-[#b0703c] text-white" : "bg-neutral-100 text-neutral-700"}`}>{r.place}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-neutral-900">{r.name}</span>
                <span className="block truncate text-[12px] text-neutral-500">{r.catName}</span>
              </span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
