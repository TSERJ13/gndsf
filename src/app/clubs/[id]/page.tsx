import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Lock, Mail, MapPin, Phone, TrendingUp, Trophy, Users } from "lucide-react";
import { auth } from "@/auth";
import MedalIcon from "@/components/MedalIcon";
import { db } from "@/lib/db";
import { getLang, getT } from "@/lib/i18n/server";
import { clubName } from "@/lib/clubName";
import { CATEGORY_LABELS, DISCIPLINE_LABELS, categoryFor } from "@/lib/labels";
import { cityEn, englishName } from "@/lib/translit";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";

async function load(id: string) {
  const club = await db.club.findUnique({ where: { id } });
  if (!club || !club.isActive) return null;
  return club;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const club = await load((await params).id);
  const t = await getT();
  if (!club) return { title: t("კლუბები") };
  const name = clubName(club);
  return {
    title: `${name} — ${t("სტუდია")}`,
    description: `${name} · ${club.city} · ${t("მიღწევები, მედლები და სპორტსმენები")}`,
    openGraph: { title: name, images: club.logoUrl ? [club.logoUrl] : undefined },
  };
}

type Podium = { key: string; date: Date; compId: string; comp: string; label: string; names: string; place: number; ids: string[] };

export default async function ClubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const club = await load(id);
  if (!club) notFound();
  const t = await getT();
  const en = (await getLang()) === "en";
  const loggedIn = !!(await auth())?.user;
  const vis = club.contactVisibility;
  const signedIn = vis === "public" || (vis === "members" && loggedIn);
  const pname = (a: { firstName: string; lastName: string; firstNameEn?: string | null; lastNameEn?: string | null }) =>
    en ? `${a.firstNameEn || englishName(a.firstName)} ${a.lastNameEn || englishName(a.lastName)}` : `${a.firstName} ${a.lastName}`;
  const cname = (c: { name: string; nameEn: string | null }) => (en && c.nameEn) || c.name;

  const [members, couples, entries, regs] = await Promise.all([
    db.clubMembership.findMany({
      where: { clubId: id, endDate: null, athlete: { isActive: true, status: "APPROVED" } },
      include: { athlete: true },
    }),
    db.partnership.findMany({ where: { clubId: id, endDate: null }, include: { leader: true, follower: true } }),
    db.entry.findMany({
      where: { clubIdSnapshot: id, result: { isNot: null } },
      include: { result: true, event: { include: { competition: true } }, athlete: true, partnership: { include: { leader: true, follower: true } } },
    }),
    db.compRegistration.findMany({
      where: { clubId: id, place: { not: null }, category: { resultsPublished: true } },
      include: { competition: true, category: true, athlete: true, partner: true },
    }),
  ]);
  const paired = new Set(
    (
      await db.partnership.findMany({
        where: { endDate: null, OR: [{ leaderId: { in: members.map((m) => m.athleteId) } }, { followerId: { in: members.map((m) => m.athleteId) } }] },
        select: { leaderId: true, followerId: true },
      })
    ).flatMap((p) => [p.leaderId, p.followerId]),
  );
  const soloCount = members.filter((m) => !paired.has(m.athleteId)).length;


  const athletes = members.map((m) => m.athlete).sort((a, b) => a.lastName.localeCompare(b.lastName, "ka"));
  const athleteIds = athletes.map((a) => a.id);
  const ranking = await db.rankingEntry.findMany({
    where: { position: { lte: 10 }, OR: [{ athleteId: { in: athleteIds } }, { partnershipId: { in: couples.map((c) => c.id) } }] },
    include: { athlete: true, partnership: { include: { leader: true, follower: true } } },
    orderBy: [{ position: "asc" }],
    take: 8,
  });

  // Results from both sources: official ranking events and tournament categories.
  const all: Podium[] = [];
  const rankedComps = new Set<string>();
  for (const e of entries) {
    const comp = e.event.competition;
    rankedComps.add(comp.id);
    all.push({
      key: e.id,
      date: comp.startDate,
      compId: comp.id,
      comp: cname(comp),
      label: `${t(CATEGORY_LABELS[e.event.ageCategory])} · ${t(DISCIPLINE_LABELS[e.event.discipline])}`,
      names: e.partnership ? `${pname(e.partnership.leader)} – ${pname(e.partnership.follower)}` : e.athlete ? pname(e.athlete) : "",
      ids: e.partnership ? [e.partnership.leaderId, e.partnership.followerId] : e.athleteId ? [e.athleteId] : [],
      place: e.result!.placement,
    });
  }
  for (const r of regs) {
    if (rankedComps.has(r.competitionId)) continue;
    all.push({
      key: r.id,
      date: r.category.day ?? r.competition.startDate,
      compId: r.competitionId,
      comp: cname(r.competition),
      label: r.category.name,
      names: [r.athlete && pname(r.athlete), r.partner && pname(r.partner), r.guestName].filter(Boolean).join(" – "),
      ids: [r.athleteId, r.partnerId].filter(Boolean) as string[],
      place: r.place!,
    });
  }
  const medals = { 1: 0, 2: 0, 3: 0 } as Record<number, number>;
  for (const p of all) if (p.place <= 3) medals[p.place]++;
  const finals = all.filter((p) => p.place <= 6).length;
  const comps = new Set(all.map((p) => p.compId)).size;
  const byComp = new Map<string, { compId: string; comp: string; date: Date; m: Record<number, number>; finals: number }>();
  for (const p of all) {
    const g = byComp.get(p.compId) ?? { compId: p.compId, comp: p.comp, date: p.date, m: { 1: 0, 2: 0, 3: 0 }, finals: 0 };
    if (p.place <= 3) g.m[p.place]++;
    if (p.place <= 6) g.finals++;
    if (p.date < g.date) g.date = p.date;
    byComp.set(p.compId, g);
  }
  const achievements = [...byComp.values()].filter((g) => g.finals > 0).sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 10);
  const totalMedals = medals[1] + medals[2] + medals[3];
  // Who earned what for the studio: per athlete / couple.
  const byWho = new Map<string, { names: string; m: Record<number, number>; finals: number; best: Podium }>();
  for (const p of all) {
    if (!p.names || p.place > 6) continue;
    const g = byWho.get(p.names) ?? { names: p.names, m: { 1: 0, 2: 0, 3: 0 }, finals: 0, best: p };
    if (p.place <= 3) g.m[p.place]++;
    g.finals++;
    if (p.place < g.best.place || (p.place === g.best.place && p.date > g.best.date)) g.best = p;
    byWho.set(p.names, g);
  }
  const perAthlete = new Map<string, { m: Record<number, number>; finals: number; best: Podium | null }>();
  for (const p of all) {
    if (p.place > 6) continue;
    for (const aid of p.ids) {
      const g = perAthlete.get(aid) ?? { m: { 1: 0, 2: 0, 3: 0 }, finals: 0, best: null };
      if (p.place <= 3) g.m[p.place]++;
      g.finals++;
      if (!g.best || p.place < g.best.place || (p.place === g.best.place && p.date > g.best.date)) g.best = p;
      perAthlete.set(aid, g);
    }
  }
  const score = (id: string) => { const g = perAthlete.get(id); return g ? g.m[1] * 1e6 + g.m[2] * 1e4 + g.m[3] * 100 + g.finals : 0; };
  const roster = [...athletes].sort((a, b) => score(b.id) - score(a.id) || a.lastName.localeCompare(b.lastName, "ka"));
  const people = [...byWho.values()].sort((a, b) => b.m[1] - a.m[1] || b.m[2] - a.m[2] || b.m[3] - a.m[3] || b.finals - a.finals);

  const name = clubName(club);
  const other = club.nameEn ? (name === club.nameEn ? club.name : club.nameEn) : null;
  const city = en ? cityEn(club.city) : club.city;
  const MON = [t("იან"), t("თებ"), t("მარ"), t("აპრ"), t("მაი"), t("ივნ"), t("ივლ"), t("აგვ"), t("სექ"), t("ოქტ"), t("ნოე"), t("დეკ")];
  const mon = (d: Date) => MON[d.getUTCMonth()];
  const card = "overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm";
  const head = (Icon: typeof Trophy, title: string, extra?: React.ReactNode) => (
    <div className="flex items-center gap-3 px-5 py-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><Icon size={19} /></span>
      <h2 className="min-w-0 flex-1 text-[17px] font-bold text-neutral-900">{title}</h2>
      {extra}
    </div>
  );

  return (
    <div className="bg-[#f6f5f3] pb-24">
      <section className="relative overflow-hidden bg-gradient-to-br from-[#8B1E0F] to-[#4a0e06] text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/[0.06]" />
        <div className="relative mx-auto max-w-[1100px] px-4 pb-8 pt-8 md:px-6 md:pt-12">
          <Link href="/clubs" className="inline-flex items-center gap-1 text-[13px] text-white/70 hover:text-white">‹ {t("კლუბები")}</Link>
          <div className="mt-4 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
            <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-white/20 bg-white md:h-28 md:w-28">
              {club.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={club.logoUrl} alt={name} className="h-full w-full object-cover" />
              ) : (
                <Users size={34} className="text-neutral-300" />
              )}
            </span>
            <div className="min-w-0">
              <h1 className="text-[28px] font-bold leading-tight md:text-[36px]">{name}</h1>
              {other && <div className="mt-0.5 text-[14px] text-white/70">{other}</div>}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13.5px] text-white/80 sm:justify-start">
                <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{city}, {t("საქართველო")}</span>
                <span className="inline-flex items-center gap-1.5"><Users size={14} />{athletes.length} {t("სპორტსმენი")}</span>
              </div>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-3 gap-2 sm:gap-3">
            {([1, 2, 3] as const).map((pl) => (
              <div key={pl} className="flex flex-col items-center rounded-2xl bg-white/[0.08] px-2 pb-3 pt-3.5 ring-1 ring-inset ring-white/10 sm:flex-row sm:justify-center sm:gap-3 sm:py-4">
                <MedalIcon place={pl} size={34} />
                <div className="mt-1.5 text-center sm:mt-0 sm:text-left">
                  <div className="text-[28px] font-black leading-none tabular-nums">{medals[pl]}</div>
                  <div className="mt-1 text-[11.5px] text-white/70">{pl === 1 ? t("ოქრო") : pl === 2 ? t("ვერცხლი") : t("ბრინჯაო")}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[13px] text-white/75 sm:justify-start">
            <span><b className="text-white">{totalMedals}</b> {t("მედალი")}</span>
            <span><b className="text-white">{finals}</b> {t("ფინალი")}</span>
            <span><b className="text-white">{comps}</b> {t("შეჯიბრება")}</span>
            <span><b className="text-white">{couples.length}</b> {t("წყვილი")}</span>
            <span><b className="text-white">{soloCount}</b> {t("სოლო")}</span>
          </div>
        </div>
      </section>

      <div className="mx-auto mt-6 grid max-w-[1100px] items-start gap-5 px-4 md:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <section className={card}>
            {head(Trophy, t("მიღწევები"))}
            {achievements.length === 0 ? (
              <p className="border-t border-neutral-100 px-5 py-8 text-center text-[13.5px] text-neutral-400">{t("პრიზიორი ადგილები ჯერ არ არის.")}</p>
            ) : (
              achievements.map((g) => (
                <Link key={g.compId} href={`/competitions/${g.compId}`} className="flex items-center gap-3 border-t border-neutral-100 px-5 py-3.5 transition-colors hover:bg-neutral-50">
                  <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#8B1E0F]/[0.08] text-[#8B1E0F]">
                    <span className="text-[16px] font-black leading-none tabular-nums">{g.date.getUTCDate()}</span>
                    <span className="mt-0.5 text-[9.5px] font-bold uppercase leading-none">{mon(g.date)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{g.comp}</span>
                    <span className="block text-[12px] text-neutral-500">{g.date.getUTCFullYear()} · {g.finals} {t("ფინალი")}</span>
                  </span>
                  <span className="flex shrink-0 items-end gap-2">
                    {([1, 2, 3] as const).filter((pl) => g.m[pl] > 0).map((pl) => (
                      <span key={pl} className="flex items-center gap-0.5">
                        <MedalIcon place={pl} size={20} />
                        <span className="text-[13px] font-bold tabular-nums text-neutral-700">{g.m[pl]}</span>
                      </span>
                    ))}
                  </span>
                </Link>
              ))
            )}
          </section>

          <section className={card}>
            {head(Users, t("სპორტსმენები"), <span className="text-[13px] font-semibold text-neutral-400">{athletes.length}</span>)}
            {athletes.length === 0 ? (
              <p className="border-t border-neutral-100 px-5 py-8 text-center text-[13.5px] text-neutral-400">{t("სპორტსმენები ჯერ არ არის.")}</p>
            ) : (
              <div className="grid border-t border-neutral-100 sm:grid-cols-2">
                {roster.map((a, i) => {
                  const g = perAthlete.get(a.id);
                  const medalsOf = g ? ([1, 2, 3] as const).filter((pl) => g.m[pl] > 0) : [];
                  return (
                    <Link key={a.id} href={`/athletes/${a.id}`} className={`flex items-center gap-3 border-neutral-100 px-5 py-3 transition-colors hover:bg-neutral-50 ${i > 0 ? "border-t" : ""} ${i === 1 ? "sm:border-t-0" : ""} sm:odd:border-r`}>
                      {a.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.photoUrl} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[13px] font-bold text-neutral-500">{a.firstName[0]}{a.lastName[0]}</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-neutral-900">{pname(a)}</span>
                        <span className="block truncate text-[11.5px] text-neutral-500">
                          {CATEGORY_LABELS[categoryFor(a.birthDate)]}
                          {g?.best ? ` · ${en ? `best: place ${g.best.place}` : `საუკეთესო: ${g.best.place} ადგილი`}` : ""}
                        </span>
                      </span>
                      {medalsOf.length > 0 ? (
                        <span className="flex shrink-0 items-end gap-1.5">
                          {medalsOf.map((pl) => (
                            <span key={pl} className="flex items-center gap-0.5">
                              <MedalIcon place={pl} size={17} />
                              <span className="text-[12.5px] font-bold tabular-nums text-neutral-700">{g!.m[pl]}</span>
                            </span>
                          ))}
                        </span>
                      ) : g ? (
                        <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-500">{g.finals} {t("ფინალი")}</span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-5">
          <section className={card}>
            {head(TrendingUp, t("ეროვნული რეიტინგი"))}
            {ranking.length === 0 ? (
              <p className="border-t border-neutral-100 px-5 py-6 text-center text-[13px] text-neutral-400">{t("ტოპ 10-ში ჯერ არავინაა.")}</p>
            ) : (
              ranking.map((r) => (
                <div key={r.id} className="flex items-center gap-3 border-t border-neutral-100 px-5 py-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[14px] font-black tabular-nums ${r.position <= 3 ? "bg-[#8B1E0F] text-white" : "bg-neutral-100 text-neutral-600"}`}>{r.position}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-neutral-900">
                      {r.partnership ? `${pname(r.partnership.leader)} – ${pname(r.partnership.follower)}` : r.athlete ? pname(r.athlete) : ""}
                    </span>
                    <span className="block truncate text-[11.5px] text-neutral-500">{t(CATEGORY_LABELS[r.ageCategory])} · {t(DISCIPLINE_LABELS[r.discipline])}</span>
                  </span>
                </div>
              ))
            )}
            <Link href="/rankings" className="flex items-center justify-between border-t border-neutral-100 px-5 py-3 text-[13px] font-semibold text-[#8B1E0F]">
              {t("სრული რეიტინგი")} <ChevronRight size={15} />
            </Link>
          </section>

          {(club.address || (vis !== "hidden" && (club.phone || club.email))) && (
            <section className={card}>
              {head(MapPin, t("კონტაქტი"))}
              <div className="space-y-0 border-t border-neutral-100">
                {club.address && (
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${club.address}, ${club.city}`)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-5 py-3 text-[13.5px] text-neutral-800 hover:bg-neutral-50">
                    <MapPin size={16} className="shrink-0 text-[#8B1E0F]" />
                    <span className="min-w-0 flex-1">{club.address}, {city}</span>
                  </a>
                )}
                {vis === "members" && !loggedIn && (club.phone || club.email) && (
                  <Link href="/login" className="flex items-center gap-3 border-t border-neutral-100 px-5 py-3 text-[13px] text-neutral-500 hover:bg-neutral-50">
                    <Lock size={15} className="shrink-0 text-neutral-400" />
                    <span className="min-w-0 flex-1">{t("ტელეფონი და ელფოსტა ჩანს შესვლის შემდეგ")}</span>
                    <ChevronRight size={15} className="shrink-0 text-neutral-300" />
                  </Link>
                )}
                {signedIn && club.phone && (
                  <a href={`tel:${club.phone.replace(/\s/g, "")}`} className="flex items-center gap-3 border-t border-neutral-100 px-5 py-3 text-[13.5px] text-neutral-800 hover:bg-neutral-50">
                    <Phone size={16} className="shrink-0 text-[#8B1E0F]" />
                    {club.phone}
                  </a>
                )}
                {signedIn && club.email && (
                  <a href={`mailto:${club.email}`} className="flex items-center gap-3 border-t border-neutral-100 px-5 py-3 text-[13.5px] text-neutral-800 hover:bg-neutral-50">
                    <Mail size={16} className="shrink-0 text-[#8B1E0F]" />
                    <span className="truncate">{club.email}</span>
                  </a>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
