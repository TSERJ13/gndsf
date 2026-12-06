import Link from "next/link";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { CATEGORY_LABELS, categoryFor, fmtDate as fmtDateBase } from "@/lib/labels";
import { loadMe, fmtPoints } from "@/lib/athleteApp";
import { Avatar, Band, card } from "./Hero";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: `GNDSF ${t("სპორტსმენი")}` };
}

export default async function AthleteHome() {
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const { athlete, club, partner } = await loadMe();
  const now = new Date();

  const [points, ranks, entries, upcoming] = await Promise.all([
    db.rankingPoint.aggregate({ where: { athleteId: athlete.id, validUntil: { gte: now } }, _sum: { points: true } }),
    db.rankingEntry.findMany({
      where: { OR: [{ athleteId: athlete.id }, { partnership: { endDate: null, OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } }] },
      orderBy: { position: "asc" },
      take: 1,
    }),
    db.entry.findMany({
      where: { OR: [{ athleteId: athlete.id }, { partnership: { OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } }] },
      include: { result: true },
    }),
    db.calendarEvent.findMany({ where: { date: { gte: new Date(now.getTime() - 864e5) } }, orderBy: { date: "asc" }, take: 3 }),
  ]);
  const best = ranks[0];
  const placements = entries.filter((e) => e.result).map((e) => e.result!.placement);
  const bestPlace = placements.length ? Math.min(...placements) : null;
  const name = `${athlete.firstName} ${athlete.lastName}`;

  const tile = (label: string, value: string) => (
    <div className={card}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{label}</div>
      <div className="mt-1 text-[26px] font-bold leading-none text-[#8B1E0F] tabular-nums">{value}</div>
    </div>
  );

  return (
    <div>
      <Band title={t("გამარჯობა")}>
        <div className="mt-4 flex items-center gap-4">
          <Avatar url={athlete.photoUrl} name={athlete.firstName} size={72} />
          <div className="min-w-0">
            <div className="truncate text-[20px] font-bold leading-tight">{name}</div>
            <div className="mt-0.5 text-[13px] text-white/80">
              {CATEGORY_LABELS[categoryFor(athlete.birthDate)]}
              {club && <> · {club.name}</>}
            </div>
            {partner && <div className="text-[13px] text-white/80">{t("პარტნიორი:")} {partner.firstName} {partner.lastName}</div>}
            <div className="mt-1.5 inline-block rounded-full bg-white/15 px-3 py-0.5 text-[12px] font-bold tracking-wider">GID {athlete.gid}</div>
          </div>
        </div>
      </Band>

      <div className="space-y-4 px-4 pt-4">
        <div className="grid grid-cols-2 gap-3">
          {tile(t("აქტიური ქულები"), fmtPoints(points._sum.points ?? 0))}
          {tile(t("რეიტინგში"), best ? `#${best.position}` : "—")}
          {tile(t("შეჯიბრება"), String(entries.length))}
          {tile(t("საუკეთესო ადგილი"), bestPlace ? String(bestPlace) : "—")}
        </div>

        <Link href="/athlete/card" className={`${card} flex items-center justify-between`}>
          <div>
            <div className="font-bold">{t("ჩემი ციფრული ბარათი")}</div>
            <div className="text-[13px] text-neutral-500">{t("QR და შტრიხკოდი შეჯიბრებაზე რეგისტრაციისთვის")}</div>
          </div>
          <span className="text-2xl text-[#8B1E0F]">›</span>
        </Link>

        <section>
          <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-wider text-neutral-500">{t("უახლოესი შეჯიბრებები")}</h2>
          {upcoming.length === 0 ? (
            <div className={`${card} text-sm text-neutral-500`}>{t("კალენდარი ცარიელია.")}</div>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((e) => (
                <li key={e.id} className={`${card} flex items-center gap-3`}>
                  <div className="w-14 shrink-0 rounded-lg bg-[#f6f3f1] py-1.5 text-center">
                    <div className="text-[18px] font-bold leading-none text-[#8B1E0F]">{e.date.getDate()}</div>
                    <div className="mt-0.5 text-[10px] font-semibold uppercase text-neutral-500">
                      {new Intl.DateTimeFormat(t.lang === "en" ? "en-GB" : "ka-GE", { month: "short" }).format(e.date)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{t.lang === "en" && e.titleEn ? e.titleEn : e.title}</div>
                    <div className="text-[12px] text-neutral-500">{e.city} · {fmtDate(e.date)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
