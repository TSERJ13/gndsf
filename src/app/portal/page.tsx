import Link from "next/link";
import FadeImg from "@/components/FadeImg";
import { Building2, ChevronRight, HeartHandshake, Trophy, Users, Newspaper, Check, User, History, ChevronDown, CreditCard } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
import { auditLabel, timeAgo } from "@/lib/auditLabels";
import { dayLong, dayShort, loadClubLedger, loadClubTournaments } from "@/lib/clubTournament";
import ClubTournamentCard, { type CardData } from "@/components/portal/ClubTournamentCard";
import { Camera, UserPlus, Plus, Minus, CalendarDays } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "დაფა · პანელი" };


async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (e) {
    console.error("dashboard query failed:", e);
    return fallback;
  }
}

export default async function Dashboard() {
  const user = await requireUser();
  const scope = clubScope(user);
  const inClub = scope ? { clubMemberships: { some: { clubId: scope.clubId, endDate: null } } } : {};
  const coupleWhere = scope ? { OR: [{ leader: inClub }, { follower: inClub }] } : {};
  const federation = !scope;
  const reviewer = can(user, "ATHLETE_APPROVE");

  const [athletes, couples, clubs, competitions, pendingAthletes, returnedAthletes, pendingStudios, pendingEcards, pendingEdits, pendingTransfers, audit, club, soloCount, clubTransfers] =
    await Promise.all([
      safe(db.athlete.count({ where: { isActive: true, status: "APPROVED", ...inClub } }), 0),
      safe(db.partnership.count({ where: { endDate: null, ...coupleWhere } }), 0),
      federation ? safe(db.club.count({ where: { isActive: true } }), 0) : 0,
      federation ? safe(db.competition.count(), 0) : 0,
      safe(db.athlete.count({ where: { status: "PENDING", ...inClub } }), 0),
      scope ? safe(db.athlete.count({ where: { status: "REJECTED", ...inClub } }), 0) : 0,
      can(user, "CLUB_SIGNUP_REVIEW") ? safe(db.clubRegistration.count({ where: { status: "PENDING" } }), 0) : 0,
      can(user, "ECARD_REVIEW") ? safe(db.athleteRegistration.count({ where: { status: "PENDING" } }), 0) : 0,
      can(user, "ATHLETE_EDIT_REVIEW") ? safe(db.athleteEditRequest.count({ where: { status: "PENDING" } }), 0) : 0,
      federation ? safe(db.clubTransferRequest.count({ where: { status: "PENDING" } }), 0) : 0,
      federation
        ? safe(db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 10, include: { user: { select: { name: true } } } }), [])
        : [],
      scope ? safe(db.club.findUnique({ where: { id: scope.clubId }, select: { name: true, logoUrl: true } }), null) : null,
      scope
        ? safe(
            db.athlete.count({
              where: { isActive: true, status: "APPROVED", gender: "FEMALE", asLeader: { none: { endDate: null } }, asFollower: { none: { endDate: null } }, ...inClub },
            }),
            0,
          )
        : 0,
      scope
        ? safe(db.clubTransferRequest.count({ where: { status: "PENDING", OR: [{ fromClubId: scope.clubId }, { toClubId: scope.clubId }] } }), 0)
        : 0,
    ]);

  // Tournaments open for this club's entries
  const openComps = scope
    ? await safe(
        db.competition.findMany({
          where: { registrationOpen: true, categories: { some: {} }, OR: [{ registrationDeadline: null }, { registrationDeadline: { gt: new Date() } }] },
          orderBy: { startDate: "asc" },
          take: 3,
          select: { id: true, name: true, city: true, startDate: true, registrationDeadline: true, _count: { select: { registrations: { where: { clubId: scope.clubId } } } } },
        }),
        [],
      )
    : [];
  // Club extras: its tournaments (schedule, money, results), things to fix,
  // the payments journal and what is coming up.
  const SITE = "https://gndsf.ge";
  const [clubComps, ledger, noPhoto, unpairedBoys, upcoming] = scope
    ? await Promise.all([
        safe(loadClubTournaments(scope.clubId, SITE), []),
        safe(loadClubLedger(scope.clubId, 5), []),
        safe(db.athlete.findMany({ where: { isActive: true, status: "APPROVED", photoUrl: null, ...inClub }, select: { id: true, firstName: true, lastName: true }, take: 20 }), []),
        safe(
          db.athlete.findMany({
            where: { isActive: true, status: "APPROVED", gender: "MALE", asLeader: { none: { endDate: null } }, asFollower: { none: { endDate: null } }, ...inClub },
            select: { id: true, firstName: true, lastName: true },
            take: 20,
          }),
          [],
        ),
        safe(db.calendarEvent.findMany({ where: { date: { gte: new Date(Date.now() - 86400000) } }, orderBy: { date: "asc" }, take: 3 }), []),
      ])
    : [[], [], [], [], []];
  const cards: CardData[] = clubComps.map((x) => {
    const row = (r: (typeof x.rows)[number]) => ({
      id: r.id,
      day: r.day ? r.day.toISOString() : null,
      dayLabel: r.day ? dayLong(r.day) : "დღე ჯერ არ არის",
      time: r.time,
      catName: r.catName,
      start: r.start,
      personKey: r.personKey,
      name: r.name,
      place: r.place ? (r.placeTo ? `${r.place}-${r.placeTo}` : String(r.place)) : null,
    });
    const e = x.comp.endDate && x.comp.endDate.getTime() !== x.comp.startDate.getTime() ? x.comp.endDate : null;
    const sameMonth = e && e.getUTCMonth() === x.comp.startDate.getUTCMonth();
    return {
      id: x.comp.id,
      name: x.comp.name,
      when: e ? (sameMonth ? `${x.comp.startDate.getUTCDate()}–${dayShort(e)}` : `${dayShort(x.comp.startDate)} – ${dayShort(e)}`) : dayShort(x.comp.startDate),
      where: [x.comp.city, x.comp.venue].filter(Boolean).join(", "),
      daysLeft: x.daysLeft,
      finished: x.finished,
      cur: x.cur,
      total: x.total,
      collected: x.collected,
      due: x.due,
      regCount: x.rows.length,
      rows: x.rows.map(row),
      people: x.people.map((p) => ({ key: p.key, name: p.name, count: p.count, fee: p.fee, paid: p.paid, text: p.text, url: p.url, start: x.rows.find((r) => r.personKey === p.key && r.start)?.start ?? null })),
      results: x.results.map(row),
      clubName: x.clubName,
      clubUrl: x.clubUrl,
      clubText: x.clubText,
    };
  });
  const openOnly = openComps.filter((c) => !cards.some((d) => d.id === c.id));
  const fixCount = noPhoto.length + unpairedBoys.length;
  const names = (l: { firstName: string; lastName: string }[]) => l.slice(0, 3).map((a) => `${a.firstName} ${a.lastName}`).join(", ") + (l.length > 3 ? ` და კიდევ ${l.length - 3}` : "");
  const ddmm = (d: Date) => new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "long", timeZone: "Asia/Tbilisi" }).format(d);

  // What needs a decision now, most urgent first.
  const todo = [
    reviewer && pendingAthletes > 0 && { n: pendingAthletes, text: "ათლეტი ელოდება დამტკიცებას", href: "/portal/athletes?status=PENDING" },
    pendingEcards > 0 && { n: pendingEcards, text: "E-Card განაცხადი — მისანიჭებელია", href: "/portal/e-cards" },
    pendingStudios > 0 && { n: pendingStudios, text: "სტუდიის განაცხადი", href: "/portal/club-registrations" },
    pendingEdits > 0 && { n: pendingEdits, text: "მონაცემების შეცვლის მოთხოვნა", href: "/portal/edit-requests" },
    pendingTransfers > 0 && { n: pendingTransfers, text: "ტრანსფერის მოთხოვნა", href: "/portal/transfers" },
    scope && returnedAthletes > 0 && { n: returnedAthletes, text: "ათლეტი დაბრუნდა შესასწორებლად", href: "/portal/athletes?status=REJECTED" },
    scope && clubTransfers > 0 && { n: clubTransfers, text: "ტრანსფერის მოთხოვნა ღიაა", href: "/portal/transfers" },
    scope && pendingAthletes > 0 && { n: pendingAthletes, text: "ათლეტი ფედერაციის განხილვაშია", href: "/portal/athletes?status=PENDING" },
  ].filter(Boolean) as { n: number; text: string; href: string }[];

  const firstName = user.name && !/ადმინ|პრეზიდენტ/.test(user.name) ? user.name.split(" ")[0] : "";

  // Big tappable tiles. They replace both the old small number boxes and the
  // "quick actions" pills, so there is one clear place to tap.
  type Tile = { label: string; hint: string; href: string; icon: React.ElementType; value?: number; badge?: number };
  const tiles: Tile[] = scope
    ? []
    : [
        { label: "ათლეტები", hint: "დამტკიცებული", href: "/portal/athletes", icon: Users, value: athletes },
        { label: "წყვილები", hint: "მოქმედი", href: "/portal/partnerships", icon: HeartHandshake, value: couples },
        { label: "სტუდიები", hint: "დამატება და მართვა", href: "/portal/clubs", icon: Building2, value: clubs },
        { label: "შეჯიბრებები", hint: "შექმნა და შედეგები", href: "/portal/competitions", icon: Trophy, value: competitions },
        { label: "E-Cards", hint: "განაცხადები და მინიჭება", href: "/portal/e-cards", icon: CreditCard, badge: pendingEcards || undefined },
        { label: "სიახლეები", hint: "დაწერა და გამოქვეყნება", href: "/portal/news", icon: Newspaper },
      ];

  const card = "rounded-2xl border border-neutral-200 bg-white shadow-sm";

  return (
    <div className="space-y-6 md:space-y-8">
      {scope ? (
        <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#8B1E0F] to-[#5c1209] p-5 text-white shadow-sm md:px-8 md:py-6">
          <div className="flex items-center gap-4 md:gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-[24px] font-black text-[#8B1E0F] ring-2 ring-white/70 md:h-[72px] md:w-[72px]">
              {club?.logoUrl ? (
                <FadeImg src={club.logoUrl} alt="" className="object-cover" />
              ) : (
                (club?.name ?? "").trim().charAt(0)
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-white/70">{club?.name}</div>
              <h1 className="text-[22px] font-bold leading-tight md:text-[28px]">გამარჯობა{firstName ? `, ${firstName}` : ""}</h1>
            </div>
            <Link
              href="/portal/athletes/new"
              className="hidden h-11 shrink-0 items-center justify-center rounded-xl bg-white px-5 text-[15px] font-bold text-[#8B1E0F] transition-transform hover:scale-[1.02] md:inline-flex"
            >
              + ათლეტის დამატება
            </Link>
          </div>
        </header>
      ) : (
        <header>
          <h1 className="text-[26px] font-bold leading-tight text-neutral-900 md:text-[32px]">გამარჯობა{firstName ? `, ${firstName}` : ""}</h1>
        </header>
      )}

      {openOnly.length > 0 && (
        <section className="space-y-2.5">
          {openOnly.map((c) => (
            <Link
              key={c.id}
              href={`/portal/tournaments/${c.id}`}
              className={`${card} flex items-center gap-3.5 border-[#8B1E0F]/25 p-3.5 transition-all hover:border-[#8B1E0F] hover:shadow-md active:scale-[0.99]`}
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F] text-white shadow-sm">
                <Trophy size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#8B1E0F]">რეგისტრაცია ღიაა</span>
                <span className="block truncate text-[15px] font-bold text-neutral-900">{c.name}</span>
                <span className="block truncate text-[12px] text-neutral-500">
                  {ddmm(c.startDate)} · {c.city}{c.registrationDeadline ? ` · ვადა ${ddmm(c.registrationDeadline)}` : ""}
                </span>
              </span>
              {c._count.registrations > 0 ? (
                <span className="shrink-0 rounded-full bg-green-100 px-2.5 py-1 text-[12px] font-bold text-green-800">✓ {c._count.registrations}</span>
              ) : (
                <ChevronRight size={20} className="shrink-0 text-neutral-400" />
              )}
            </Link>
          ))}
        </section>
      )}

      {todo.length > 0 && (
        <section>
          <h2 className="mb-3 text-[13px] font-bold text-neutral-500">მოსაგვარებელი</h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {todo.map((t) => (
              <Link key={t.href + t.text} href={t.href} className={`${card} flex items-center gap-3 p-3.5 transition-colors hover:border-[#8B1E0F] active:bg-neutral-50`}>
                <span className="flex h-10 min-w-10 items-center justify-center rounded-xl bg-[#8B1E0F] px-2 text-[17px] font-black text-white">{t.n}</span>
                <span className="flex-1 text-[14px] font-medium leading-snug text-neutral-800">{t.text}</span>
                <ChevronRight size={20} className="text-neutral-400" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {!scope && todo.length === 0 && (
        <div className={`${card} flex items-center gap-3 p-4 text-[15px] text-neutral-600`}>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-50 text-green-700"><Check size={16} /></span>
          ყველაფერი განხილულია.
        </div>
      )}

      {scope && (
        <section className="grid grid-cols-3 gap-2.5 md:gap-4">
          {[
            { v: athletes, l: "ათლეტი", href: "/portal/athletes", Icon: Users },
            { v: couples, l: "წყვილი", href: "/portal/partnerships", Icon: HeartHandshake },
            { v: soloCount, l: "სოლო", href: "/portal/solo", Icon: User },
          ].map((x) => (
            <Link
              key={x.l}
              href={x.href}
              className={`${card} flex flex-col items-center px-2 py-4 text-center transition-all hover:border-[#8B1E0F]/40 hover:shadow-md active:scale-[0.98] md:flex-row md:gap-4 md:px-6 md:py-5 md:text-left`}
            >
              <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F] md:flex">
                <x.Icon size={24} />
              </span>
              <div>
                <div className="text-[28px] font-black leading-none tabular-nums text-neutral-900 md:text-[34px]">{x.v}</div>
                <div className="mt-1.5 text-[13px] font-medium text-neutral-500 md:text-[14px]">{x.l}</div>
              </div>
            </Link>
          ))}
        </section>
      )}
      {cards.map((d) => <ClubTournamentCard key={d.id} d={d} />)}
      {scope && fixCount > 0 && (
        <section className={card + " overflow-hidden"}>
          <div className="flex items-center justify-between px-4 py-3.5">
            <h2 className="text-[15px] font-bold text-neutral-900">გასასწორებელი</h2>
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#8B1E0F] px-1.5 text-[12px] font-bold text-white">{fixCount}</span>
          </div>
          {noPhoto.length > 0 && (
            <Link href="/portal/athletes" className="flex items-center gap-3 border-t border-neutral-100 px-4 py-3 active:bg-neutral-50">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><Camera size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-neutral-900">{noPhoto.length} ათლეტს ფოტო აკლია</span>
                <span className="block truncate text-[12px] text-neutral-500">{names(noPhoto)}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-neutral-400" />
            </Link>
          )}
          {unpairedBoys.length > 0 && (
            <Link href="/portal/solo" className="flex items-center gap-3 border-t border-neutral-100 px-4 py-3 active:bg-neutral-50">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><UserPlus size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-neutral-900">{unpairedBoys.length} ბიჭი დასაწყვილებელია</span>
                <span className="block truncate text-[12px] text-neutral-500">{names(unpairedBoys)}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-neutral-400" />
            </Link>
          )}
        </section>
      )}
      {scope && ledger.length > 0 && (
        <section className={card + " overflow-hidden"}>
          <div className="flex items-center justify-between px-4 py-3.5">
            <h2 className="text-[15px] font-bold text-neutral-900">გადახდების ჟურნალი</h2>
          </div>
          {ledger.map((it) => (
            <div key={it.key} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-2.5">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${it.dir === "in" ? "bg-green-50 text-green-700" : "bg-[#8B1E0F]/10 text-[#8B1E0F]"}`}>
                {it.dir === "in" ? <Plus size={17} /> : <Minus size={17} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-neutral-900">{it.label}</span>
                <span className="block truncate text-[11.5px] text-neutral-500">{ddmm(it.at)} · {it.comp}</span>
              </span>
              <span className={`shrink-0 text-[14px] font-bold tabular-nums ${it.dir === "in" ? "text-green-700" : "text-[#8B1E0F]"}`}>{it.dir === "in" ? "+" : "−"}{it.amount}{it.cur}</span>
            </div>
          ))}
          <Link href="/portal/payments" className="flex items-center justify-between border-t border-neutral-100 px-4 py-3 text-[13px] font-semibold text-[#8B1E0F]">
            ყველა გადახდა <ChevronRight size={16} />
          </Link>
        </section>
      )}
      {scope && upcoming.length > 0 && (
        <section className={card + " overflow-hidden"}>
          <div className="flex items-center justify-between px-4 py-3.5">
            <h2 className="text-[15px] font-bold text-neutral-900">მომავალი ღონისძიებები</h2>
            <Link href="/calendar" className="text-[12.5px] font-semibold text-[#8B1E0F]">კალენდარი</Link>
          </div>
          {upcoming.map((e) => (
            <div key={e.id} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><CalendarDays size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-neutral-900">{e.title}</span>
                <span className="block text-[11.5px] text-neutral-500">{ddmm(e.date)} · {e.city}</span>
              </span>
            </div>
          ))}
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`${card} relative flex min-h-[132px] flex-col justify-between p-4 transition-all hover:border-[#8B1E0F]/40 hover:shadow-md active:scale-[0.98] md:min-h-[150px] md:p-5`}
            >
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
                  <Icon size={22} />
                </span>
                {t.value !== undefined && (
                  <span className="text-[30px] font-black leading-none tabular-nums text-neutral-900 md:text-[34px]">{t.value}</span>
                )}
                {t.badge ? (
                  <span className="absolute right-3 top-3 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#B83A14] px-1.5 text-[12px] font-bold text-white">
                    {t.badge}
                  </span>
                ) : null}
              </div>
              <div className="mt-4">
                <div className="text-[15px] font-bold leading-tight text-neutral-900">{t.label}</div>
                <div className="mt-0.5 text-[12px] leading-snug text-neutral-500">{t.hint}</div>
              </div>
            </Link>
          );
        })}
      </section>

      {federation && (
        <details className={`${card} group overflow-hidden`}>
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 transition-colors hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
              <History size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-neutral-900">ბოლო ცვლილებები</span>
              <span className="block truncate text-[12px] text-neutral-500">
                {audit[0] ? `${auditLabel(audit[0].action)} · ${timeAgo(audit[0].createdAt)}` : "ჯერ არაფერი"}
              </span>
            </span>
            <ChevronDown size={20} className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="divide-y divide-neutral-100 border-t border-neutral-100">
            {audit.map((a) => (
              <li key={a.id} className="flex gap-3 px-4 py-2.5">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#c49a5b]" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-[13.5px] font-semibold text-neutral-900">{auditLabel(a.action)}</span>
                    <span className="text-[12px] text-neutral-400">{timeAgo(a.createdAt)}</span>
                  </div>
                  {a.detail && <div className="mt-0.5 break-words text-[12.5px] text-neutral-600">{a.detail}</div>}
                  <div className="text-[11.5px] text-neutral-400">{a.user?.name ?? "სისტემა"}</div>
                </div>
              </li>
            ))}
            {audit.length === 0 && <li className="px-4 py-6 text-center text-neutral-400">ჯერ არაფერი.</li>}
          </ul>
        </details>
      )}
    </div>
  );
}
