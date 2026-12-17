import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Mail, MapPin, Medal, Phone, TrendingUp, Trophy, Users } from "lucide-react";
import { db } from "@/lib/db";
import { getLang, getT } from "@/lib/i18n/server";
import { clubName } from "@/lib/clubName";
import { CATEGORY_LABELS, DISCIPLINE_LABELS, categoryFor } from "@/lib/labels";
import { cityEn, englishName } from "@/lib/translit";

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

type Podium = { key: string; date: Date; compId: string; comp: string; label: string; names: string; place: number };

export default async function ClubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const club = await load(id);
  if (!club) notFound();
  const t = await getT();
  const en = (await getLang()) === "en";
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
      place: r.place!,
    });
  }
  const medals = { 1: 0, 2: 0, 3: 0 } as Record<number, number>;
  for (const p of all) if (p.place <= 3) medals[p.place]++;
  const finals = all.filter((p) => p.place <= 6).length;
  const comps = new Set(all.map((p) => p.compId)).size;
  const podiums = all.filter((p) => p.place <= 3).sort((a, b) => b.date.getTime() - a.date.getTime() || a.place - b.place).slice(0, 12);

  const name = clubName(club);
  const other = club.nameEn ? (name === club.nameEn ? club.name : club.nameEn) : null;
  const city = en ? cityEn(club.city) : club.city;
  const fmt = (d: Date) => new Intl.DateTimeFormat(en ? "en-GB" : "ka-GE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
  const medalColor = (p: number) => (p === 1 ? "bg-[#E8B931] text-[#5a4100]" : p === 2 ? "bg-[#C9CDD2] text-[#3c4046]" : "bg-[#D08A4F] text-[#4a2608]");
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

          <div className="mt-7 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {[
              [medals[1], t("ოქრო"), "#E8B931"],
              [medals[2], t("ვერცხლი"), "#C9CDD2"],
              [medals[3], t("ბრინჯაო"), "#D08A4F"],
              [finals, t("ფინალი"), ""],
              [comps, t("შეჯიბრება"), ""],
              [couples.length, t("წყვილი"), ""],
            ].map(([v, l, e]) => (
              <div key={String(l)} className="rounded-2xl bg-white/10 px-2 py-3 text-center backdrop-blur-sm">
                <div className="flex items-center justify-center gap-1.5 text-[24px] font-black leading-none tabular-nums">{e ? <span className="h-3 w-3 rounded-full ring-2 ring-white/30" style={{ background: String(e) }} /> : null}{v}</div>
                <div className="mt-1.5 text-[11.5px] text-white/70">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto mt-6 grid max-w-[1100px] items-start gap-5 px-4 md:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <section className={card}>
            {head(Medal, t("მიღწევები"))}
            {podiums.length === 0 ? (
              <p className="border-t border-neutral-100 px-5 py-8 text-center text-[13.5px] text-neutral-400">{t("პრიზიორი ადგილები ჯერ არ არის.")}</p>
            ) : (
              podiums.map((p) => (
                <Link key={p.key} href={`/competitions/${p.compId}`} className="flex items-center gap-3 border-t border-neutral-100 px-5 py-3 transition-colors hover:bg-neutral-50">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-black ${medalColor(p.place)}`}>{p.place}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{p.names}</span>
                    <span className="block truncate text-[12px] text-neutral-500">{p.label} · {p.comp} · {fmt(p.date)}</span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-neutral-300" />
                </Link>
              ))
            )}
          </section>

          <section className={card}>
            {head(Users, t("სპორტსმენები"), <span className="text-[13px] font-semibold text-neutral-400">{athletes.length}</span>)}
            {athletes.length === 0 ? (
              <p className="border-t border-neutral-100 px-5 py-8 text-center text-[13.5px] text-neutral-400">{t("სპორტსმენები ჯერ არ არის.")}</p>
            ) : (
              <div className="grid grid-cols-2 gap-px border-t border-neutral-100 bg-neutral-100 sm:grid-cols-3">
                {athletes.map((a) => (
                  <Link key={a.id} href={`/athletes/${a.id}`} className="flex items-center gap-2.5 bg-white px-3.5 py-3 transition-colors hover:bg-neutral-50">
                    {a.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.photoUrl} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[12px] font-bold text-neutral-500">{a.firstName[0]}{a.lastName[0]}</span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold text-neutral-900">{pname(a)}</span>
                      <span className="block truncate text-[11.5px] text-neutral-500">{CATEGORY_LABELS[categoryFor(a.birthDate)]}</span>
                    </span>
                  </Link>
                ))}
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

          {(club.address || club.phone || club.email) && (
            <section className={card}>
              {head(MapPin, t("კონტაქტი"))}
              <div className="space-y-0 border-t border-neutral-100">
                {club.address && (
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${club.address}, ${club.city}`)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-5 py-3 text-[13.5px] text-neutral-800 hover:bg-neutral-50">
                    <MapPin size={16} className="shrink-0 text-[#8B1E0F]" />
                    <span className="min-w-0 flex-1">{club.address}, {city}</span>
                  </a>
                )}
                {club.phone && (
                  <a href={`tel:${club.phone.replace(/\s/g, "")}`} className="flex items-center gap-3 border-t border-neutral-100 px-5 py-3 text-[13.5px] text-neutral-800 hover:bg-neutral-50">
                    <Phone size={16} className="shrink-0 text-[#8B1E0F]" />
                    {club.phone}
                  </a>
                )}
                {club.email && (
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
