import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, ChevronRight, Clock, MapPin, Plus, Trophy } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import { db } from "@/lib/db";
import { requireAnyUser } from "@/lib/rbac";
import { collectedOf, currencySign, registrationIsOpen } from "@/lib/tournament";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ტურნირები · პანელი") };
}

const fmt = (d: Date, o: Intl.DateTimeFormatOptions, lang: "ka" | "en" = "ka") => new Intl.DateTimeFormat((lang === "en" ? "en-GB" : "ka-GE"), { ...o, timeZone: "Asia/Tbilisi" }).format(d);

export default async function ClubTournaments() {
  const t = await getT();
  const user = await requireAnyUser();
  if (user.role === "SEMINAR_ORGANIZER") return <OrganizerTournaments userId={user.id} />;
  if (user.role !== "CLUB_MANAGER" || !user.clubId) redirect("/portal/competitions");
  const clubId = user.clubId;
  const since = new Date(Date.now() - 2 * 86400_000);
  const yearAgo = new Date(Date.now() - 365 * 86400_000);
  const [upcoming, past] = await Promise.all([
    db.competition.findMany({ where: { categories: { some: {} }, startDate: { gte: since } }, orderBy: { startDate: "asc" } }),
    db.competition.findMany({
      where: { startDate: { lt: since, gte: yearAgo }, registrations: { some: { clubId } } },
      orderBy: { startDate: "desc" },
      take: 10,
    }),
  ]);
  const regs = await db.compRegistration.findMany({
    where: { clubId, competitionId: { in: [...upcoming, ...past].map((c) => c.id) } },
    select: { competitionId: true, athleteId: true, partnerId: true, guestName: true, id: true, fee: true, paid: true, partnerPaid: true, place: true, category: { select: { resultsPublished: true } } },
  });
  const stats = (id: string) => {
    const mine = regs.filter((r) => r.competitionId === id);
    const people = new Set(mine.flatMap((r) => [r.athleteId ?? r.guestName ?? r.id, r.partnerId].filter(Boolean)));
    const total = mine.reduce((s, r) => s + (r.fee ?? 0), 0);
    const collected = mine.reduce((s, r) => s + collectedOf(r), 0);
    const medals = mine.filter((r) => r.category.resultsPublished && r.place && r.place <= 3).length;
    return { entries: mine.length, people: people.size, total, collected, medals };
  };
  const name = (c: (typeof upcoming)[number]) => (t.lang === "en" && c.nameEn) || c.name;
  const dayDiff = (d: Date) => Math.ceil((d.getTime() - Date.now()) / 86400000);
  const when = (n: number) => (n <= 0 ? t("დღეს") : n === 1 ? t("ხვალ") : `${n} ${t("დღეში")}`);

  const hero = upcoming[0];
  const rest = upcoming.slice(1);
  const card = "overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm";

  const row = (c: (typeof upcoming)[number], finished = false) => {
    const st = stats(c.id);
    const open = !finished && registrationIsOpen(c);
    const n = dayDiff(c.startDate);
    return (
      <Link key={c.id} href={`/portal/tournaments/${c.id}`} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-3 transition-colors hover:bg-neutral-50 active:bg-neutral-50">
        <span className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl ${st.entries && !finished ? "bg-[#8B1E0F] text-white" : finished ? "bg-neutral-100 text-neutral-500" : "bg-[#8B1E0F]/[0.08] text-[#8B1E0F]"}`}>
          <span className="text-[17px] font-black leading-none tabular-nums">{fmt(c.startDate, { day: "numeric" }, t.lang)}</span>
          <span className="mt-0.5 text-[10px] font-bold uppercase leading-none">{fmt(c.startDate, { month: "short" }, t.lang).replace(".", "")}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{name(c)}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-neutral-500">
            <span>{t(c.city)}{finished ? "" : ` · ${when(n)}`}</span>
            {st.entries > 0 && <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-bold text-green-700">{st.people} {t("მონაწილე")}</span>}
            {finished && st.medals > 0 && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">🏅 {st.medals}</span>}
            {open && st.entries === 0 && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">{t("რეგისტრაცია ღიაა")}</span>}
          </span>
        </span>
        <ChevronRight size={17} className="shrink-0 text-neutral-300" />
      </Link>
    );
  };

  let heroEl: React.ReactNode = null;
  if (hero) {
    const st = stats(hero.id);
    const open = registrationIsOpen(hero);
    const n = dayDiff(hero.startDate);
    const dl = hero.registrationDeadline ? dayDiff(hero.registrationDeadline) : null;
    const cur = currencySign(hero.currency);
    heroEl = (
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#8B1E0F] to-[#5c1209] text-white shadow-lg">
        <div className="px-5 pb-4 pt-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${open ? "bg-white text-[#8B1E0F]" : "bg-white/15 text-white/85"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${open ? "bg-green-500" : "bg-white/60"}`} />
              {open ? t("რეგისტრაცია ღიაა") : t("რეგისტრაცია დახურულია")}
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">{when(n)}</span>
          </div>
          <h2 className="mt-3 text-[22px] font-bold leading-tight">{name(hero)}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-white/80">
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />{fmt(hero.startDate, { day: "numeric", month: "long" }, t.lang)}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{t(hero.city)}{hero.venue ? ` · ${hero.venue}` : ""}</span>
            {hero.registrationDeadline && open && (
              <span className="inline-flex items-center gap-1.5"><Clock size={14} />{t("ვადა")} {fmt(hero.registrationDeadline, { day: "numeric", month: "long" }, t.lang)}{dl !== null && dl <= 3 ? ` · ${when(dl)}` : ""}</span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-px bg-white/10">
          {[
            [String(st.people), t("მონაწილე")],
            [String(st.entries), t("გამოსვლა")],
            [st.total ? `${st.collected}/${st.total}${cur}` : "—", t("შეგროვებული")],
          ].map(([v, l]) => (
            <div key={l} className="bg-[#7a1a0d]/60 px-3 py-3 text-center">
              <div className="text-[18px] font-black tabular-nums leading-none">{v}</div>
              <div className="mt-1 text-[11px] text-white/70">{l}</div>
            </div>
          ))}
        </div>
        <div className="flex gap-2 p-3">
          <Link href={`/portal/tournaments/${hero.id}`} className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white text-[14px] font-bold text-[#8B1E0F] active:scale-[0.99]">
            {open && st.entries === 0 ? <><Plus size={17} />{t("დარეგისტრირება")}</> : <>{t("გახსნა")}<ChevronRight size={17} /></>}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <PageTitle icon={Trophy}>{t("ტურნირები")}</PageTitle>

      {upcoming.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white/60 px-6 py-10 text-center">
          <Trophy size={28} className="mx-auto text-neutral-300" />
          <p className="mt-3 text-sm text-neutral-500">{t("ამჟამად ტურნირი რეგისტრაციისთვის არ არის.")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0">{heroEl}</div>
          {rest.length > 0 && (
            <section className={card + " min-w-0"}>
              <div className="px-4 py-3.5 text-[15px] font-bold text-neutral-900">{t("მომავალი ტურნირები")}</div>
              {rest.map((c) => row(c))}
            </section>
          )}
        </div>
      )}

      {past.length > 0 && (
        <section className={card}>
          <div className="px-4 py-3.5 text-[15px] font-bold text-neutral-900">{t("დასრულებული")}</div>
          {past.map((c) => row(c, true))}
        </section>
      )}
    </div>
  );
}

// Organizer: only the tournaments assigned to them.
async function OrganizerTournaments({ userId }: { userId: string }) {
  const t = await getT();
  const comps = await db.competition.findMany({
    where: { organizerId: userId },
    orderBy: { startDate: "desc" },
    include: { _count: { select: { registrations: true, categories: true } } },
  });
  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F] text-white shadow-sm">
          <Trophy size={22} />
        </span>
        <div>
          <h1 className="text-[24px] font-bold leading-tight text-neutral-900">{t("ჩემი ტურნირები")}</h1>
          <p className="text-[13px] text-neutral-500">{t("ტურნირები, რომლებიც თქვენ გაქვთ მიბმული")}</p>
        </div>
      </header>
      {comps.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">{t("ჯერ ტურნირი არ გაქვთ მიბმული.")}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {comps.map((c) => (
            <div key={c.id} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-neutral-900">{(t.lang === "en" && c.nameEn) || c.name}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[12.5px] text-neutral-500">
                    <span className="inline-flex items-center gap-1"><MapPin size={13} />{t(c.city)}</span>
                    <span>{fmt(c.startDate, { day: "numeric", month: "long", year: "numeric" }, t.lang)}</span>
                  </div>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${registrationIsOpen(c) ? "bg-green-100 text-green-800" : "bg-neutral-100 text-neutral-500"}`}>{registrationIsOpen(c) ? t("ღიაა") : t("დახურულია")}</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Link href={`/portal/competitions/${c.id}/entries`} className="rounded-xl bg-[#8B1E0F] px-3 py-2.5 text-center text-sm font-semibold text-white">{t("რეგისტრაციები (")}{c._count.registrations})</Link>
                <Link href={`/portal/competitions/${c.id}/registration`} className="rounded-xl border border-neutral-300 px-3 py-2.5 text-center text-sm font-semibold text-neutral-800">{t("კატეგორიები (")}{c._count.categories})</Link>
                <Link href={`/portal/competitions/${c.id}/results`} className="rounded-xl border border-neutral-300 px-3 py-2.5 text-center text-sm font-semibold text-neutral-800">{t("შედეგები")}</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
