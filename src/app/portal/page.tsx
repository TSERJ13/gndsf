import { upcomingTransitions } from "@/lib/transitions";
import Link from "next/link";
import { clubName } from "@/lib/clubName";
import FadeImg from "@/components/FadeImg";
import { Bell, Building2, ChevronRight, HeartHandshake, Trophy, Users, Newspaper, Check, User, History, ChevronDown, CreditCard } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
import { auditLabel, timeAgo } from "@/lib/auditLabels";
import { loadClubLedger, loadClubTournaments } from "@/lib/clubTournament";
import { toCardData } from "@/lib/clubCard";
import { loadClubUpcoming } from "@/lib/clubUpcoming";
import ClubTournamentCard, { type CardData } from "@/components/portal/ClubTournamentCard";
import { Camera, UserPlus, Plus, Minus, CalendarDays } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("დაფა · პანელი") };
}


async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (e) {
    console.error("dashboard query failed:", e);
    return fallback;
  }
}

export default async function Dashboard() {
  const t = await getT();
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
      scope ? safe(db.club.findUnique({ where: { id: scope.clubId }, select: { name: true, nameEn: true, nameLang: true, logoUrl: true } }), null) : null,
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
        safe(loadClubLedger(scope.clubId, 5, t.lang), []),
        safe(db.athlete.findMany({ where: { isActive: true, status: "APPROVED", photoUrl: null, ...inClub }, select: { id: true, firstName: true, lastName: true }, take: 20 }), []),
        safe(
          db.athlete.findMany({
            where: { isActive: true, status: "APPROVED", gender: "MALE", asLeader: { none: { endDate: null } }, asFollower: { none: { endDate: null } }, ...inClub },
            select: { id: true, firstName: true, lastName: true },
            take: 20,
          }),
          [],
        ),
        safe(loadClubUpcoming(scope.clubId, 4, t.lang), []),
      ])
    : [[], [], [], [], []];
  const cards: CardData[] = clubComps.map((c) => toCardData(c, t.lang));
  const openOnly = openComps.filter((c) => !cards.some((d) => d.id === c.id));
  const fixCount = noPhoto.length + unpairedBoys.length;
  const names = (l: { firstName: string; lastName: string }[]) => l.slice(0, 3).map((a) => `${a.firstName} ${a.lastName}`).join(", ") + (l.length > 3 ? ` ${t("და კიდევ")} ${l.length - 3}` : "");
  const ddmm = (d: Date) => new Intl.DateTimeFormat(t.lang === "en" ? "en-GB" : "ka-GE", { day: "numeric", month: "long", timeZone: "Asia/Tbilisi" }).format(d);

  // What needs a decision now, most urgent first.
  const todo = [
    reviewer && pendingAthletes > 0 && { n: pendingAthletes, text: t("ათლეტი ელოდება დამტკიცებას"), href: "/portal/athletes?status=PENDING" },
    pendingEcards > 0 && { n: pendingEcards, text: t("E-Card განაცხადი — მისანიჭებელია"), href: "/portal/e-cards" },
    pendingStudios > 0 && { n: pendingStudios, text: t("სტუდიის განაცხადი"), href: "/portal/club-registrations" },
    pendingEdits > 0 && { n: pendingEdits, text: t("მონაცემების შეცვლის მოთხოვნა"), href: "/portal/edit-requests" },
    pendingTransfers > 0 && { n: pendingTransfers, text: t("ტრანსფერის მოთხოვნა"), href: "/portal/transfers" },
    scope && returnedAthletes > 0 && { n: returnedAthletes, text: t("ათლეტი დაბრუნდა შესასწორებლად"), href: "/portal/athletes?status=REJECTED" },
    scope && clubTransfers > 0 && { n: clubTransfers, text: t("ტრანსფერის მოთხოვნა ღიაა"), href: "/portal/transfers" },
    scope && pendingAthletes > 0 && { n: pendingAthletes, text: t("ათლეტი ფედერაციის განხილვაშია"), href: "/portal/athletes?status=PENDING" },
  ].filter(Boolean) as { n: number; text: string; href: string }[];

  // Federation: helpful reminders (not decisions) — next event, category changes, gaps in the registry.
  const remind: { n: string | number; text: string; href: string; tone: "info" | "warn" }[] = [];
  if (!scope) {
    const now = new Date();
    const [nextComp, transitions, noDocs, noPhotoAll, noManager] = await Promise.all([
      safe(db.competition.findFirst({ where: { startDate: { gte: new Date(now.toDateString()) } }, orderBy: { startDate: "asc" }, select: { id: true, name: true, nameEn: true, startDate: true } }), null),
      safe(upcomingTransitions(null), []),
      safe(db.athlete.count({ where: { isActive: true, status: "APPROVED", documents: { none: {} } } }), 0),
      safe(db.athlete.count({ where: { isActive: true, status: "APPROVED", photoUrl: null } }), 0),
      safe(db.club.count({ where: { isActive: true, managers: { none: {} } } }), 0),
    ]);
    if (nextComp) {
      const days = Math.round((new Date(nextComp.startDate.toDateString()).getTime() - new Date(now.toDateString()).getTime()) / 86400000);
      if (days <= 30)
        remind.push({
          n: days === 0 ? t("დღეს") : days === 1 ? t("ხვალ") : `${days} ${t("დღე")}`,
          text: (t.lang === "en" && nextComp.nameEn) || nextComp.name,
          href: `/portal/competitions/${nextComp.id}`,
          tone: "info",
        });
    }
    if (transitions.length > 0) remind.push({ n: transitions.length, text: t("ათლეტი 1 იანვრიდან ახალ კატეგორიაში გადადის"), href: "/portal/workspace/transitions", tone: "info" });
    if (noDocs > 0) remind.push({ n: noDocs, text: t("ათლეტს დოკუმენტი არ აქვს ატვირთული"), href: "/portal/athletes?docs=none", tone: "warn" });
    if (noPhotoAll > 0) remind.push({ n: noPhotoAll, text: t("ათლეტს ფოტო არ აქვს"), href: "/portal/athletes", tone: "warn" });
    if (noManager > 0) remind.push({ n: noManager, text: t("სტუდიას მენეჯერი არ ჰყავს"), href: "/portal/clubs", tone: "warn" });
  }

  const firstName = user.name && !/ადმინ|პრეზიდენტ/.test(user.name) ? user.name.split(" ")[0] : "";

  // Big tappable tiles. They replace both the old small number boxes and the
  // "quick actions" pills, so there is one clear place to tap.
  type Tile = { label: string; hint: string; href: string; icon: React.ElementType; value?: number; badge?: number };
  const tiles: Tile[] = scope
    ? []
    : [
        { label: t("ათლეტები"), hint: t("დამტკიცებული"), href: "/portal/athletes", icon: Users, value: athletes },
        { label: t("წყვილები"), hint: t("მოქმედი"), href: "/portal/partnerships", icon: HeartHandshake, value: couples },
        { label: t("სტუდიები"), hint: t("დამატება და მართვა"), href: "/portal/clubs", icon: Building2, value: clubs },
        { label: t("შეჯიბრებები"), hint: t("შექმნა და შედეგები"), href: "/portal/competitions", icon: Trophy, value: competitions },
        { label: "E-Cards", hint: t("განაცხადები და მინიჭება"), href: "/portal/e-cards", icon: CreditCard, badge: pendingEcards || undefined },
        { label: t("სიახლეები"), hint: t("დაწერა და გამოქვეყნება"), href: "/portal/news", icon: Newspaper },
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
                (clubDisplay(club) ?? "").trim().charAt(0)
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-white/70">{clubName(club)}</div>
              <h1 className="truncate text-[22px] font-bold leading-tight md:text-[28px]">{t("გამარჯობა")}{firstName ? `, ${firstName}` : ""}</h1>
            </div>
            <Link
              href="/portal/athletes/new"
              aria-label={t("ათლეტის დამატება")}
              className="hidden h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white text-[15px] font-bold text-[#8B1E0F] transition-transform hover:scale-[1.02] md:inline-flex xl:w-auto xl:px-5"
            >
              <Plus size={18} strokeWidth={2.5} /><span className="hidden xl:inline">{t("ათლეტის დამატება")}</span>
            </Link>
          </div>
        </header>
      ) : (
        <header>
          <h1 className="text-[26px] font-bold leading-tight text-neutral-900 md:text-[32px]">{t("გამარჯობა")}{firstName ? `, ${firstName}` : ""}</h1>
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
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#8B1E0F]">{t("რეგისტრაცია ღიაა")}</span>
                <span className="block truncate text-[15px] font-bold text-neutral-900">{c.name}</span>
                <span className="block truncate text-[12px] text-neutral-500">
                  {ddmm(c.startDate)} · {t(c.city)}{c.registrationDeadline ? ` · ${t("ვადა")} ${ddmm(c.registrationDeadline)}` : ""}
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
          <h2 className="mb-2 text-[13px] font-bold text-neutral-500">{t("მოსაგვარებელი")}</h2>
          <div className={`${card} divide-y divide-neutral-100 overflow-hidden`}>
            {todo.map((tx) => (
              <Link key={tx.href + tx.text} href={tx.href} className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-neutral-50 active:bg-neutral-100">
                <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-[#8B1E0F] px-1.5 text-[13px] font-black tabular-nums text-white">{tx.n}</span>
                <span className="min-w-0 flex-1 text-[14px] font-medium leading-snug text-neutral-800">{tx.text}</span>
                <ChevronRight size={18} className="shrink-0 text-neutral-300" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {remind.length > 0 && (
        <details className={`${card} group overflow-hidden`}>
          <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-neutral-500"><Bell size={15} /></span>
            <span className="flex-1 text-[14px] font-semibold text-neutral-800">{t("შეხსენებები")}</span>
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[12px] font-bold tabular-nums text-neutral-600">{remind.length}</span>
            <ChevronDown size={18} className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
          </summary>
          <div className="divide-y divide-neutral-100 border-t border-neutral-100">
            {remind.map((r) => (
              <Link key={r.href + r.text} href={r.href} className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-neutral-50 active:bg-neutral-100">
                <span className={`flex h-7 min-w-7 items-center justify-center whitespace-nowrap rounded-lg px-1.5 text-[12px] font-black tabular-nums ${r.tone === "warn" ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700"}`}>{r.n}</span>
                <span className="min-w-0 flex-1 text-[14px] leading-snug text-neutral-700">{r.text}</span>
                <ChevronRight size={18} className="shrink-0 text-neutral-300" />
              </Link>
            ))}
          </div>
        </details>
      )}

      {!scope && todo.length === 0 && (
        <div className={`${card} flex items-center gap-3 p-4 text-[15px] text-neutral-600`}>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-50 text-green-700"><Check size={16} /></span>
          {t("ყველაფერი განხილულია.")}
        </div>
      )}

      {scope && (
        <section className="grid grid-cols-3 gap-2.5 md:gap-4">
          {[
            { v: athletes, l: t("ათლეტი"), href: "/portal/athletes", Icon: Users },
            { v: couples, l: t("წყვილი"), href: "/portal/partnerships", Icon: HeartHandshake },
            { v: soloCount, l: t("სოლო"), href: "/portal/solo", Icon: User },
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
            <h2 className="text-[15px] font-bold text-neutral-900">{t("გასასწორებელი")}</h2>
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#8B1E0F] px-1.5 text-[12px] font-bold text-white">{fixCount}</span>
          </div>
          {noPhoto.length > 0 && (
            <Link href="/portal/athletes" className="flex items-center gap-3 border-t border-neutral-100 px-4 py-3 active:bg-neutral-50">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><Camera size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-neutral-900">{noPhoto.length} {t("ათლეტს ფოტო აკლია")}</span>
                <span className="block truncate text-[12px] text-neutral-500">{names(noPhoto)}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-neutral-400" />
            </Link>
          )}
          {unpairedBoys.length > 0 && (
            <Link href="/portal/solo?show=boys" className="flex items-center gap-3 border-t border-neutral-100 px-4 py-3 active:bg-neutral-50">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><UserPlus size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-neutral-900">{unpairedBoys.length} {t("ბიჭი დასაწყვილებელია")}</span>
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
            <h2 className="text-[15px] font-bold text-neutral-900">{t("გადახდების ჟურნალი")}</h2>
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
            {t("ყველა გადახდა")} <ChevronRight size={16} />
          </Link>
        </section>
      )}
      {scope && upcoming.length > 0 && (
        <section className={card + " overflow-hidden"}>
          <div className="flex items-center justify-between px-4 py-3.5">
            <h2 className="text-[15px] font-bold text-neutral-900">{t("მომავალი ღონისძიებები")}</h2>
            <Link href="/calendar" className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-[#8B1E0F]">{t("კალენდარი")}<ChevronRight size={15} /></Link>
          </div>
          {upcoming.map((e) => (
            <Link key={e.key} href={e.href} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-3 transition-colors hover:bg-neutral-50 active:bg-neutral-50">
              <span className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl ${e.mine ? "bg-[#8B1E0F] text-white" : "bg-[#8B1E0F]/[0.08] text-[#8B1E0F]"}`}>
                <span className="text-[17px] font-black leading-none tabular-nums">{e.day}</span>
                <span className="mt-0.5 text-[10px] font-bold uppercase leading-none">{e.month}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{e.title}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-neutral-500">
                  <span>{t(e.city)} · {e.days === 0 ? t("დღეს") : e.days === 1 ? t("ხვალ") : `${e.days} ${t("დღეში")}`}</span>
                  {e.mine ? (
                    <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-bold text-green-700">{t("დარეგისტრირებული")}</span>
                  ) : e.open ? (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">{t("რეგისტრაცია ღიაა")}</span>
                  ) : null}
                </span>
              </span>
              <ChevronRight size={17} className="shrink-0 text-neutral-300" />
            </Link>
          ))}
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tx) => {
          const Icon = tx.icon;
          return (
            <Link
              key={tx.href}
              href={tx.href}
              className={`${card} relative flex min-h-[132px] flex-col justify-between p-4 transition-all hover:border-[#8B1E0F]/40 hover:shadow-md active:scale-[0.98] md:min-h-[150px] md:p-5`}
            >
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
                  <Icon size={22} />
                </span>
                {tx.value !== undefined && (
                  <span className="text-[30px] font-black leading-none tabular-nums text-neutral-900 md:text-[34px]">{tx.value}</span>
                )}
                {tx.badge ? (
                  <span className="absolute right-3 top-3 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#B83A14] px-1.5 text-[12px] font-bold text-white">
                    {tx.badge}
                  </span>
                ) : null}
              </div>
              <div className="mt-4">
                <div className="text-[15px] font-bold leading-tight text-neutral-900">{tx.label}</div>
                <div className="mt-0.5 text-[12px] leading-snug text-neutral-500">{tx.hint}</div>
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
              <span className="block text-[15px] font-bold text-neutral-900">{t("ბოლო ცვლილებები")}</span>
              <span className="block truncate text-[12px] text-neutral-500">
                {audit[0] ? `${t(auditLabel(audit[0].action))} · ${timeAgo(audit[0].createdAt, undefined, t.lang)}` : t("ჯერ არაფერი")}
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
                    <span className="text-[13.5px] font-semibold text-neutral-900">{t(auditLabel(a.action))}</span>
                    <span className="text-[12px] text-neutral-400">{timeAgo(a.createdAt, undefined, t.lang)}</span>
                  </div>
                  {a.detail && <div className="mt-0.5 break-words text-[12.5px] text-neutral-600">{a.detail}</div>}
                  <div className="text-[11.5px] text-neutral-400">{a.user?.name ?? t("სისტემა")}</div>
                </div>
              </li>
            ))}
            {audit.length === 0 && <li className="px-4 py-6 text-center text-neutral-400">{t("ჯერ არაფერი.")}</li>}
          </ul>
        </details>
      )}
    </div>
  );
}
