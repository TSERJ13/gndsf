import Link from "next/link";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { CATEGORY_LABELS, categoryFor, fmtDate as fmtDateBase } from "@/lib/labels";
import { loadMe, loadUpcoming, daysUntil, fmtPoints } from "@/lib/athleteApp";
import { Avatar, Band, DateChip, SectionTitle, card } from "./Hero";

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

  const [points, ranks, entries, upcoming, qr] = await Promise.all([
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
    loadUpcoming(),
    QRCode.toDataURL(`https://gndsf.ge/verify/${athlete.gid}`, { margin: 1, width: 220, errorCorrectionLevel: "M" }),
  ]);
  const best = ranks[0];
  const placements = entries.filter((e) => e.result).map((e) => e.result!.placement);
  const bestPlace = placements.length ? Math.min(...placements) : null;
  const [next, ...later] = upcoming.competitions;
  const nextDays = next ? daysUntil(next.date) : 0;
  const when = (n: number) =>
    n <= 0 ? t("დღეს") : n === 1 ? t("ხვალ") : t.lang === "en" ? `in ${n} days` : `${n} ${t("დღეში")}`;
  const title = (e: { title: string; titleEn: string | null }) => (t.lang === "en" && e.titleEn ? e.titleEn : e.title);

  const tile = (label: string, value: string) => (
    <div className={card}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{label}</div>
      <div className="mt-1.5 text-[28px] font-bold leading-none text-[#8B1E0F] tabular-nums">{value}</div>
    </div>
  );

  return (
    <div>
      <Band title={`${t("გამარჯობა")}, ${athlete.firstName}`} tall />

      <div className="mx-auto -mt-9 max-w-lg space-y-5 px-4">
        {/* the licence — what the athlete shows at the competition desk */}
        <Link href="/athlete/card" className="block overflow-hidden rounded-3xl bg-white shadow-lg ring-1 ring-black/5">
          <div className="flex items-center gap-4 p-4">
            <Avatar url={athlete.photoUrl} name={athlete.firstName} size={64} ring="border-[#8B1E0F]/20 bg-[#f6f3f1] text-[#8B1E0F]" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[18px] font-bold leading-tight">{athlete.firstName} {athlete.lastName}</div>
              <div className="truncate text-[12.5px] text-neutral-500">
                {CATEGORY_LABELS[categoryFor(athlete.birthDate)]}{club && <> · {club.name}</>}
              </div>
              {partner && <div className="truncate text-[12.5px] text-neutral-500">{t("პარტნიორი:")} {partner.firstName} {partner.lastName}</div>}
              <div className="mt-1.5 flex items-center gap-2">
                <span className="rounded-full bg-[#8B1E0F]/10 px-2.5 py-0.5 text-[11.5px] font-bold tracking-wider text-[#8B1E0F]">{athlete.gid}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${athlete.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                  {athlete.isActive ? t("აქტიური") : t("შეჩერებული")}
                </span>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR" width={84} height={84} className="shrink-0 rounded-lg" />
          </div>
          <div className="flex items-center justify-between border-t border-black/5 bg-[#faf7f5] px-4 py-2.5 text-[13px] font-semibold text-[#8B1E0F]">
            <span>{t("ჩემი ციფრული ბარათი")}</span>
            <span>{t("გახსნა")} ›</span>
          </div>
        </Link>

        {/* next competition */}
        <section>
          <SectionTitle>{t("შემდეგი შეჯიბრება")}</SectionTitle>
          {next ? (
            <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#8B1E0F] to-[#4A0E05] p-4 text-white shadow-md">
              <div className="flex items-center gap-3">
                <DateChip date={next.date} lang={t.lang} tone="strong" />
                <div className="min-w-0 flex-1">
                  <div className="text-[16px] font-bold leading-snug">{title(next)}</div>
                  <div className="mt-0.5 text-[12.5px] text-white/75">{next.city} · {fmtDate(next.date)}</div>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <span className="rounded-full bg-white/15 px-3 py-1 text-[12px] font-bold">{when(nextDays)}</span>
                {next.isIntl && <span className="rounded-full bg-[#f06424] px-2.5 py-1 text-[11px] font-bold">{t("საერთაშორისო")}</span>}
              </div>
            </div>
          ) : (
            <div className={`${card} text-sm text-neutral-500`}>{t("უახლოეს დროს შეჯიბრება არ არის.")}</div>
          )}
          {later.length > 0 && (
            <ul className="mt-2 space-y-2">
              {later.slice(0, 2).map((e) => (
                <li key={e.id} className={`${card} flex items-center gap-3 !p-3`}>
                  <DateChip date={e.date} lang={t.lang} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{title(e)}</div>
                    <div className="text-[12px] text-neutral-500">{e.city} · {when(daysUntil(e.date))}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link href="/athlete/competitions" className="mt-2 block px-1 text-[13px] font-semibold text-[#8B1E0F]">{t("ყველა შეჯიბრება")} ›</Link>
        </section>

        <section>
          <SectionTitle>{t("ჩემი სეზონი")}</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {tile(t("აქტიური ქულები"), fmtPoints(points._sum.points ?? 0))}
            {tile(t("რეიტინგში"), best ? `#${best.position}` : "—")}
            {tile(t("შეჯიბრება"), String(entries.length))}
            {tile(t("საუკეთესო ადგილი"), bestPlace ? String(bestPlace) : "—")}
          </div>
        </section>
      </div>
    </div>
  );
}
