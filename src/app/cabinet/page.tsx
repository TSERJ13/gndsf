import PhotoInput from "@/components/PhotoInput";
import Image from "next/image";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAthlete } from "@/lib/rbac";
import {
  CATEGORY_LABELS,
  DISCIPLINE_LABELS,
  FORMAT_LABELS,
  categoryFor,
  categoryForYear,
  fmtDate as fmtDateBase,
} from "@/lib/labels";
import { uploadPhoto } from "./actions";
import { changeOwnPassword } from "@/app/portal/settings/actions";
import { getT } from "@/lib/i18n/server";
import DeleteAccountSection from "@/components/DeleteAccountSection";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სპორტსმენის კაბინეტი") };
}

export default async function CabinetPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; pok?: string; perror?: string; derror?: string }>;
}) {
  const t = await getT();
  const fmtDate = (d: Date) => fmtDateBase(d, t.lang);
  const user = await requireAthlete();
  const { ok, error, pok, perror, derror } = await searchParams;

  const athlete = await db.athlete.findUniqueOrThrow({
    where: { id: user.athleteId },
    include: {
      clubMemberships: { include: { club: true }, orderBy: { startDate: "desc" } },
      asLeader: { include: { follower: true }, orderBy: { startDate: "desc" } },
      asFollower: { include: { leader: true }, orderBy: { startDate: "desc" } },
      rankingPoints: {
        where: { validUntil: { gte: new Date() } },
        include: { result: { include: { entry: { include: { event: { include: { competition: true } } } } } } },
        orderBy: { earnedAt: "desc" },
      },
      documents: { orderBy: { createdAt: "desc" } },
    },
  });

  // rankings where this athlete appears — solo or via active partnership
  const rankings = await db.rankingEntry.findMany({
    where: {
      OR: [
        { athleteId: athlete.id },
        { partnership: { endDate: null, OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } },
      ],
    },
    include: { partnership: { include: { leader: true, follower: true } } },
    orderBy: { position: "asc" },
  });

  const entries = await db.entry.findMany({
    where: {
      OR: [
        { athleteId: athlete.id },
        { partnership: { OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } },
      ],
    },
    include: {
      event: { include: { competition: true } },
      partnership: { include: { leader: true, follower: true } },
      club: true,
      result: true,
    },
    orderBy: { event: { competition: { startDate: "desc" } } },
  });

  const activePoints = athlete.rankingPoints.reduce((s, p) => s + p.points, 0);
  const currentClub = athlete.clubMemberships.find((m) => !m.endDate)?.club;
  const activePartner = [
    ...athlete.asLeader.filter((p) => !p.endDate).map((p) => p.follower),
    ...athlete.asFollower.filter((p) => !p.endDate).map((p) => p.leader),
  ][0];
  const bestPlacement = entries.reduce<number | null>(
    (best, e) => (e.result && (best === null || e.result.placement < best) ? e.result.placement : best),
    null,
  );

  const R = "#8B1E0F";
  const box = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5";
  const h2 = "mb-3 px-1 text-[12px] font-bold uppercase tracking-[0.12em] text-neutral-500";
  const input =
    "mt-1 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-[16px] outline-none focus:border-[#8B1E0F]";
  const btn =
    "w-full rounded-full bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] px-6 py-3 text-[15px] font-bold text-white sm:w-auto";
  const nextCat = (() => {
    const y = new Date().getFullYear();
    const now = categoryForYear(athlete.birthDate, y);
    const next = categoryForYear(athlete.birthDate, y + 1);
    return now !== next ? { y: y + 1, next } : null;
  })();

  return (
    <div className="-mt-px bg-[#f6f3f1] pb-12">
      {/* ── hero ── */}
      <section className="bg-[radial-gradient(120%_90%_at_50%_0%,#8B1E0F_0%,#3d0d06_60%,#170605_100%)] px-4 pb-16 pt-8 text-white">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white/70 bg-white/15 sm:h-24 sm:w-24">
              {athlete.photoUrl ? (
                <Image src={athlete.photoUrl} alt="" fill className="object-cover" unoptimized />
              ) : (
                <div className="flex h-full items-center justify-center text-3xl font-bold text-white/80">
                  {athlete.firstName[0]}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">
                {t("სპორტსმენის კაბინეტი")}
              </div>
              <h1 className="mt-0.5 break-words text-[24px] font-bold leading-tight sm:text-[30px]">
                {athlete.firstName} {athlete.lastName}
              </h1>
              <div className="mt-1 text-[13px] text-white/75">GID {athlete.gid}</div>
            </div>
          </div>

          <div className="mt-3 space-y-0.5 text-[13.5px] text-white/80">
            <div>{CATEGORY_LABELS[categoryFor(athlete.birthDate)]}{currentClub && <> · {currentClub.name}</>}</div>
            {activePartner && (
              <div className="text-white/65">{t("· პარტნიორი:")}{activePartner.firstName} {activePartner.lastName}</div>
            )}
          </div>

          {nextCat && (
            <p className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-[12.5px] text-white/85 ring-1 ring-white/10">
              {nextCat.y}{" "}{t("წლის 1 იანვრიდან გადადიხართ კატეგორიაში:")}<b>{CATEGORY_LABELS[nextCat.next]}</b>
            </p>
          )}

          <div className="mt-5 grid grid-cols-3 gap-2.5">
            {[
              [String(activePoints), t("მოქმედი ქულა")],
              [String(entries.length), t("სტარტი")],
              [bestPlacement ? `#${bestPlacement}` : "—", t("საუკეთესო")],
            ].map(([v, l]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-2 py-3 text-center ring-1 ring-white/10">
                <div className="tnum text-[22px] font-bold leading-none">{v}</div>
                <div className="mt-1.5 text-[10px] font-medium uppercase tracking-wider text-white/60">{l}</div>
              </div>
            ))}
          </div>

          <Link
            href="/cabinet/card"
            className="mt-4 block rounded-full bg-white py-3 text-center text-[15px] font-bold text-[#8B1E0F] shadow-lg"
          >
            {t("ჩემი ციფრული ბარათი →")}
          </Link>
        </div>
      </section>

      <div className="relative -mt-8 rounded-t-[28px] bg-[#f6f3f1] px-4 pt-6">
        <div className="mx-auto max-w-2xl space-y-7">
          {/* ── rankings ── */}
          <section>
            <h2 className={h2}>{t("ჩემი რეიტინგი")}</h2>
            <div className="space-y-2.5">
              {rankings.map((r) => (
                <div key={r.id} className={`${box} flex items-center gap-4`}>
                  <div className="flex w-16 shrink-0 flex-col items-center">
                    <span className="tnum text-[28px] font-bold leading-none" style={{ color: R }}>#{r.position}</span>
                    {r.prevPosition && r.prevPosition !== r.position && (
                      <span className={`tnum mt-1 text-xs font-semibold ${r.position < r.prevPosition ? "text-green-600" : "text-red-600"}`}>
                        {r.position < r.prevPosition ? "▲" : "▼"}{Math.abs(r.prevPosition - r.position)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-semibold leading-snug">
                      {CATEGORY_LABELS[r.ageCategory]} · {DISCIPLINE_LABELS[r.discipline]}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-neutral-500">{t(FORMAT_LABELS[r.format])}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="tnum text-[18px] font-bold">{r.totalPoints}</div>
                    <div className="text-[10px] uppercase tracking-wider text-neutral-400">{t("ქულა")}</div>
                  </div>
                </div>
              ))}
              {rankings.length === 0 && (
                <div className={`${box} text-sm text-neutral-500`}>
                  {t("რეიტინგში ჯერ არ ხართ — პირველი შეჯიბრების შემდეგ აქ გამოჩნდება.")}
                </div>
              )}
            </div>
          </section>

          {/* ── points ── */}
          <section>
            <h2 className={h2}>{t("ქულების დეტალიზაცია")}</h2>
            <div className={`${box} !p-0`}>
              <p className="px-4 pt-3 text-[12.5px] text-neutral-500">{t("მხოლოდ მოქმედი (12 თვის) ქულები.")}</p>
              <ul className="mt-1">
                {athlete.rankingPoints.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 border-t border-black/5 px-4 py-3 first:border-0">
                    <div className="min-w-0 flex-1">
                      <div className="text-[14.5px] font-semibold leading-snug">{p.result.entry.event.competition.name}</div>
                      <div className="tnum mt-0.5 text-[12px] text-neutral-500">
                        {fmtDate(p.earnedAt)} → {fmtDate(p.validUntil)}
                      </div>
                    </div>
                    <div className="tnum shrink-0 text-[19px] font-bold" style={{ color: R }}>+{p.points}</div>
                  </li>
                ))}
                {athlete.rankingPoints.length === 0 && (
                  <li className="px-4 py-3 text-sm text-neutral-500">{t("მოქმედი ქულები არ არის.")}</li>
                )}
              </ul>
            </div>
          </section>

          {/* ── history ── */}
          <section>
            <h2 className={h2}>{t("ტურნირების ისტორია")}</h2>
            <ul className="space-y-2.5">
              {entries.map((e) => {
                const partner = e.partnership
                  ? e.partnership.leaderId === athlete.id ? e.partnership.follower : e.partnership.leader
                  : null;
                return (
                  <li key={e.id} className={`${box} flex items-start gap-3`}>
                    <div className="min-w-0 flex-1">
                      <Link href={`/competitions/${e.event.competitionId}`} className="block text-[15px] font-bold leading-snug">
                        {e.event.competition.name}
                      </Link>
                      <div className="tnum mt-0.5 text-[12.5px] text-neutral-500">
                        {fmtDate(e.event.competition.startDate)} · {e.event.competition.city}
                      </div>
                      <div className="mt-1.5 text-[12.5px] text-neutral-600">
                        {CATEGORY_LABELS[e.ageCategorySnapshot]} · {DISCIPLINE_LABELS[e.event.discipline]}
                      </div>
                      <div className="text-[12.5px] text-neutral-500">
                        {partner ? `${partner.firstName} ${partner.lastName}` : t("სოლო")}
                        {e.club?.name ? ` · ${e.club.name}` : ""}
                      </div>
                    </div>
                    <div className="tnum shrink-0 rounded-xl px-3 py-1.5 text-[18px] font-bold text-white" style={{ background: R }}>
                      {e.result ? `#${e.result.placement}` : "—"}
                    </div>
                  </li>
                );
              })}
              {entries.length === 0 && (
                <li className={`${box} text-sm text-neutral-500`}>{t("შეჯიბრებებში ჯერ არ მიგიღიათ მონაწილეობა.")}</li>
              )}
            </ul>
            <Link href={`/athletes/${athlete.id}`} className="mt-3 block px-1 text-[13px] font-semibold" style={{ color: R }}>
              {t("ჩემი საჯარო პროფილი →")}
            </Link>
          </section>

          {/* ── documents ── */}
          {athlete.documents.length > 0 && (
            <section>
              <h2 className={h2}>{t("ჩემი დოკუმენტები")}</h2>
              <ul className={`${box} !p-0`}>
                {athlete.documents.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 border-t border-black/5 px-4 py-3 text-sm first:border-0">
                    <a href={d.url} target="_blank" className="min-w-0 truncate font-medium">{d.name}</a>
                    <span className="tnum shrink-0 text-xs text-neutral-400">{fmtDate(d.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* ── account settings ── */}
          <section>
            <h2 className={h2}>{t("ანგარიშის პარამეტრები")}</h2>
            <div className="space-y-3">
              {/* photo */}
              <div className={box}>
                <div className="font-bold">{t("ფოტოს ატვირთვა")}</div>
                {ok === "photo" && <p className="mt-2 text-sm text-green-700">{t("ფოტო განახლდა.")}</p>}
                {error && (
                  <p className="mt-2 text-sm text-red-700">
                    {error === "type"
                      ? t("დაშვებულია მხოლოდ JPG, PNG ან WebP.")
                      : error === "size"
                        ? t("ფაილი 4 MB-ზე დიდია.")
                        : error === "storage"
                          ? t("ფოტოს ატვირთვა დროებით მიუწვდომელია — მიმართეთ ფედერაციას.")
                          : t("აირჩიეთ ფაილი.")}
                  </p>
                )}
                <form action={uploadPhoto} className="mt-3 space-y-3">
                  <PhotoInput className="w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-[#f6f3f1] file:px-4 file:py-2 file:font-semibold" />
                  <button className={btn}>{t("ფოტოს ატვირთვა")}</button>
                </form>
              </div>

              {/* password */}
              <details open={!!(pok || perror)} className={`${box} group`}>
                <summary className="flex cursor-pointer list-none items-center justify-between font-bold">
                  {t("პაროლის შეცვლა")}
                  <span className="text-neutral-400 transition-transform group-open:rotate-90">›</span>
                </summary>
                {pok && <p className="mt-3 text-sm text-green-700">{t("პაროლი შეიცვალა.")}</p>}
                {perror && (
                  <p className="mt-3 text-sm text-red-700">
                    {perror === "wrong" ? t("მიმდინარე პაროლი არასწორია.") : t("ახალი პაროლი მინიმუმ 8 სიმბოლო.")}
                  </p>
                )}
                <form action={changeOwnPassword} className="mt-3 space-y-3">
                  <input name="current" type="password" required autoComplete="current-password" placeholder={t("მიმდინარე პაროლი")} className={input} />
                  <input name="next" type="password" minLength={8} required autoComplete="new-password" placeholder={t("ახალი პაროლი")} className={input} />
                  <button className={btn}>{t("შეცვლა")}</button>
                </form>
              </details>

              <Link href="/privacy" className={`${box} flex items-center justify-between font-bold`}>
                {t("კონფიდენციალურობის პოლიტიკა")}
                <span className="text-neutral-400">›</span>
              </Link>
            </div>
          </section>

          <DeleteAccountSection isAthlete error={derror} />
        </div>
      </div>
    </div>
  );
}
