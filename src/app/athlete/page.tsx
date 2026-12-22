import { currentSeason, seasonStart } from "@/lib/season";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { CATEGORY_LABELS, categoryFor, fmtDate as fmtDateBase } from "@/lib/labels";
import { loadMe, loadUpcoming, daysUntil, fmtPoints } from "@/lib/athleteApp";
import { DateChip, SectionTitle, card } from "./Hero";
import { dayLong, loadAthleteSchedule } from "@/lib/clubTournament";
import { clubName as clubDisplay } from "@/lib/clubName";
import WalletButtons from "./card/WalletButtons";
import { appleWalletReady, googleWalletReady, walletToken } from "@/lib/walletToken";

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

  const schedule = await loadAthleteSchedule(athlete.id).catch(() => []);
  const [points, ranks, entries, upcoming, qr] = await Promise.all([
    db.rankingPoint.aggregate({ where: { athleteId: athlete.id, earnedAt: currentSeason() }, _sum: { points: true } }),
    db.rankingEntry.findMany({
      where: { computedAt: { gte: seasonStart() }, OR: [{ athleteId: athlete.id }, { partnership: { endDate: null, OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } }] },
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
  const congress = upcoming.federation[0];
  const nameEn = athlete.firstNameEn && athlete.lastNameEn ? `${athlete.firstNameEn} ${athlete.lastNameEn}` : null;
  const nextDays = next ? daysUntil(next.date) : 0;
  const when = (n: number) =>
    n <= 0 ? t("დღეს") : n === 1 ? t("ხვალ") : t.lang === "en" ? `in ${n} days` : `${n} ${t("დღეში")}`;
  const title = (e: { title: string; titleEn: string | null }) => (t.lang === "en" && e.titleEn ? e.titleEn : e.title);

  const chip = (value: string, label: string) => (
    <div className="flex-1 rounded-2xl bg-white/10 px-2 py-2.5 text-center ring-1 ring-white/10">
      <div className="text-[20px] font-bold leading-none tabular-nums">{value}</div>
      <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-white/60">{label}</div>
    </div>
  );

  return (
    <div className="bg-[#f6f3f1]">
      {/* ── hero: the licence as a wallet card ── */}
      <section className="bg-[radial-gradient(120%_80%_at_50%_0%,#8B1E0F_0%,#3d0d06_55%,#170605_100%)] px-4 pb-14 pt-[calc(env(safe-area-inset-top)+16px)] text-white">
        <div className="mx-auto max-w-lg">
          <div className="mb-4 flex items-center justify-between px-1">
            <div>
              <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-white/55">GNDSF Athletes</div>
              <div className="text-[19px] font-bold leading-tight">{t("გამარჯობა")}, {athlete.firstName}</div>
            </div>
            <Image src="/brand/logo-header@2x.png" alt="" width={40} height={40} className="brightness-0 invert opacity-80" />
          </div>

          <Link href="/athlete/card" aria-label={t("ჩემი ციფრული ბარათი")} className="relative block overflow-hidden rounded-[26px] bg-[#fffaf3] text-neutral-900 shadow-2xl ring-1 ring-[#c49a5b]/45">
            {/* emblem watermark */}
            <Image src="/brand/logo-header@2x.png" alt="" width={260} height={260} className="pointer-events-none absolute -bottom-14 -left-12 opacity-[0.06]" />
            <div className="relative p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Image src="/brand/logo-header@2x.png" alt="" width={28} height={28} />
                  <div className="leading-tight">
                    <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#8B1E0F]">GNDSF</div>
                    <div className="text-[11px] text-neutral-500">{t("სპორტსმენის ლიცენზია")} · {new Date().getFullYear()}</div>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${athlete.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${athlete.isActive ? "bg-green-600" : "bg-red-600"}`} />
                  {athlete.isActive ? t("აქტიური") : t("შეჩერებული")}
                </span>
              </div>

              <div className="mt-4 flex items-center gap-4">
                <div className="relative h-[112px] w-[88px] shrink-0 overflow-hidden rounded-2xl bg-[#f0e8dd] shadow-sm ring-1 ring-black/5">
                  {athlete.photoUrl ? (
                    <Image src={athlete.photoUrl} alt="" fill className="object-cover" unoptimized />
                  ) : (
                    <div className="flex h-full items-center justify-center text-4xl font-bold text-[#c49a5b]">{athlete.firstName[0]}</div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[20px] font-bold leading-[1.15] [overflow-wrap:anywhere]">{athlete.firstName} {athlete.lastName}</div>
                  {nameEn && <div className="mt-0.5 truncate text-[12.5px] text-neutral-500">{nameEn}</div>}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-[#8B1E0F]/10 px-2.5 py-1 text-[11.5px] font-semibold text-[#8B1E0F]">{CATEGORY_LABELS[categoryFor(athlete.birthDate)]}</span>
                    {club && <span className="max-w-full truncate rounded-full bg-neutral-900/5 px-2.5 py-1 text-[11.5px] font-medium text-neutral-700">{clubDisplay(club)}</span>}
                  </div>
                  {partner && <div className="mt-1.5 truncate text-[12px] text-neutral-500">{partner.firstName} {partner.lastName}</div>}
                </div>
              </div>

              <div className="my-4 h-px bg-gradient-to-r from-transparent via-[#c49a5b]/70 to-transparent" />

              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-400">GID</div>
                  <div className="truncate text-[18px] font-bold tracking-[0.12em] text-[#8B1E0F] tabular-nums">{athlete.gid}</div>
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#8B1E0F] px-3 py-1.5 text-[11.5px] font-semibold text-white">
                    {t("ბარათის გახსნა")} <span aria-hidden>›</span>
                  </span>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="QR" width={92} height={92} className="shrink-0 rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-black/5" />
              </div>
            </div>
          </Link>

          <WalletButtons apple={appleWalletReady()} google={googleWalletReady()} token={walletToken(athlete.id)} />

          <div className="mt-4 flex gap-2.5">
            {chip(fmtPoints(points._sum.points ?? 0), t("ქულა"))}
            {chip(best ? `#${best.position}` : "—", t("რეიტინგი"))}
            {chip(String(entries.length), t("შეჯიბრება"))}
            {chip(bestPlace ? String(bestPlace) : "—", t("ადგილი"))}
          </div>
        </div>
      </section>

      {/* ── light sheet ── */}
      <div className="relative -mt-7 rounded-t-[30px] bg-[#f6f3f1] px-4 pb-4 pt-6">
        <div className="mx-auto max-w-lg space-y-5">
          {schedule.map((s) => {
            const days = [...new Set(s.rows.map((r) => (r.day ? dayLong(r.day) : t("დღე ჯერ არ არის"))))];
            return (
              <section key={s.comp.id}>
                <SectionTitle>{t("ჩემი გრაფიკი")}</SectionTitle>
                <div className={`${card} overflow-hidden !p-0`}>
                  <div className="flex items-center gap-3 bg-gradient-to-br from-[#8B1E0F] to-[#5c1209] px-4 py-3.5 text-white">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15.5px] font-bold">{t.lang === "en" && s.comp.nameEn ? s.comp.nameEn : s.comp.name}</div>
                      <div className="truncate text-[12px] text-white/75">{[s.comp.venue, s.comp.city && t(s.comp.city)].filter(Boolean).join(", ")}</div>
                    </div>
                    {s.start ? (
                      <div className="shrink-0 rounded-xl bg-white px-2.5 py-1 text-center text-[#8B1E0F]">
                        <div className="text-[20px] font-black leading-none tabular-nums">{s.start}</div>
                        <div className="text-[9px] font-bold uppercase tracking-wider">{t("ნომერი")}</div>
                      </div>
                    ) : null}
                  </div>
                  {days.map((day) => (
                    <div key={day}>
                      <div className="bg-neutral-50 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">{day}</div>
                      {s.rows.filter((r) => (r.day ? dayLong(r.day) : t("დღე ჯერ არ არის")) === day).map((r) => (
                        <div key={r.id} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-2.5">
                          <span className={`w-[52px] shrink-0 rounded-lg py-1 text-center text-[13px] font-bold tabular-nums ${r.time ? "bg-[#8B1E0F]/[0.08] text-[#8B1E0F]" : "bg-neutral-100 text-neutral-400"}`}>{r.time ?? "—"}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-semibold">{r.catName}</span>
                            <span className="block truncate text-[11.5px] text-neutral-500">{r.dances}</span>
                          </span>
                          {r.published && r.place ? <span className="shrink-0 rounded-full bg-[#c49a5b] px-2 py-0.5 text-[11px] font-bold text-white">{r.placeTo ? `${r.place}-${r.placeTo}` : r.place}</span> : null}
                        </div>
                      ))}
                    </div>
                  ))}
                  <Link href={s.link} className="block border-t border-neutral-100 px-4 py-3 text-[13px] font-semibold text-[#8B1E0F]">{t("გახსნა და გაზიარება")} ›</Link>
                </div>
              </section>
            );
          })}

          <section>
            <SectionTitle>{t("შემდეგი შეჯიბრება")}</SectionTitle>
            {next ? (
              <div className={`${card} flex items-center gap-3.5 !p-3.5`}>
                <DateChip date={next.date} lang={t.lang} tone="strong" />
                <div className="min-w-0 flex-1">
                  <div className="text-[15.5px] font-bold leading-snug">{title(next)}</div>
                  <div className="mt-0.5 text-[12.5px] text-neutral-500">{t(next.city)} · {fmtDate(next.date)}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="rounded-full bg-[#8B1E0F] px-3 py-1 text-[12px] font-bold text-white">{when(nextDays)}</div>
                  {next.isIntl && <div className="mt-1 text-[10px] font-bold uppercase text-[#f06424]">{t("საერთაშორისო")}</div>}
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
                      <div className="text-[12px] text-neutral-500">{t(e.city)} · {when(daysUntil(e.date))}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/athlete/competitions" className="mt-2 block px-1 text-[13px] font-semibold text-[#8B1E0F]">{t("ყველა შეჯიბრება")} ›</Link>
          </section>

          {congress && (
            <section>
              <SectionTitle>{t("ფედერაციის ღონისძიებები")}</SectionTitle>
              <div className={`${card} flex items-center gap-3 border-l-4 border-l-[#c49a5b] !p-3`}>
                <DateChip date={congress.date} lang={t.lang} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{title(congress)}</div>
                  <div className="text-[12px] text-neutral-500">{t(congress.city)} · {fmtDate(congress.date)}</div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
