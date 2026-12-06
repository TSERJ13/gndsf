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

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-10 pt-5 md:px-6 md:pt-16">
      {/* ── identity card ── */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-coal p-5 md:rounded-xl md:p-12">
        <div className="flex flex-col items-center gap-5 text-center md:flex-row md:items-start md:gap-8 md:text-left">
          <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl md:h-32 md:w-32 md:rounded-lg border border-line bg-ink">
            {athlete.photoUrl ? (
              <Image src={athlete.photoUrl} alt="" fill className="object-cover" unoptimized />
            ) : (
              <div className="flex h-full items-center justify-center text-4xl font-bold text-line">
                {athlete.firstName[0]}
              </div>
            )}
          </div>
          <div className="w-full min-w-0 flex-1">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#f0f0f0] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#555] dark:bg-[#222] dark:text-[#aaa]">
              <span>GID {athlete.gid}</span>
              <span className="h-1 w-1 rounded-full bg-[#aaa]"></span>
              <span>{t("სპორტსმენის კაბინეტი")}</span>
            </div>
            <h1 className="heading-display mt-2 break-words text-[28px] leading-tight md:text-5xl">
              {athlete.firstName} {athlete.lastName}
            </h1>
            <div className="mt-2 text-sm text-smoke">
              {CATEGORY_LABELS[categoryFor(athlete.birthDate)]}
              {currentClub && <> · {currentClub.name}</>}
              {activePartner && (
                <>{" "}{t("· პარტნიორი:")}{activePartner.firstName} {activePartner.lastName}</>
              )}
            </div>
            {(() => {
              const y = new Date().getFullYear();
              const now = categoryForYear(athlete.birthDate, y);
              const next = categoryForYear(athlete.birthDate, y + 1);
              return now !== next ? (
                <p className="mt-2 rounded border border-wine/40 bg-wine/5 px-3 py-1.5 text-xs text-wine">
                  {y + 1}{" "}{t("წლის 1 იანვრიდან გადადიხართ კატეგორიაში:")}<b>{CATEGORY_LABELS[next]}</b>
                </p>
              ) : null;
            })()}
            <div className="mt-5 md:mt-6">
              <Link
                href="/cabinet/card"
                className="block w-full rounded-full text-center md:inline-block md:w-auto bg-[#005eb8] px-6 py-3 text-[15px] font-bold text-white transition-opacity hover:opacity-90"
              >
                {t("ჩემი ციფრული ბარათი →")}
              </Link>
            </div>
            <form action={uploadPhoto} className="mt-4 flex flex-col items-stretch gap-3 md:flex-row md:flex-wrap md:items-center">
              <PhotoInput className="w-full text-sm text-smoke md:w-auto file:mr-3 file:cursor-pointer file:rounded-full file:border file:border-line file:bg-transparent file:px-4 file:py-2 file:text-sm file:font-semibold file:text-silver hover:file:border-[#005eb8]" />
              <button className="rounded-full bg-coal border border-line px-5 py-3 text-[14px] md:py-2 font-bold text-silver transition-colors hover:border-[#005eb8] hover:text-[#005eb8]">
                {t("ფოტოს ატვირთვა")}
              </button>
            </form>
            {ok === "photo" && (
              <p className="mt-2 text-sm text-green-400">{t("ფოტო განახლდა.")}</p>
            )}
            {error && (
              <p className="mt-2 text-sm text-flame">
                {error === "type"
                  ? t("დაშვებულია მხოლოდ JPG, PNG ან WebP.")
                  : error === "size"
                    ? t("ფაილი 4 MB-ზე დიდია.")
                    : error === "storage"
                      ? t("ფოტოს ატვირთვა დროებით მიუწვდომელია — მიმართეთ ფედერაციას.")
                      : t("აირჩიეთ ფაილი.")}
              </p>
            )}
          </div>
          <div className="grid w-full shrink-0 grid-cols-3 gap-2 border-t border-line pt-4 text-center md:w-auto md:gap-6 md:border-0 md:pt-0 md:text-right">
            <div>
              <div className="tnum text-2xl font-bold text-wine md:text-3xl">{activePoints}</div>
              <div className="text-[11px] uppercase tracking-wider text-smoke md:text-xs">{t("მოქმედი ქულა")}</div>
            </div>
            <div>
              <div className="tnum text-2xl font-bold md:text-3xl">{entries.length}</div>
              <div className="text-xs uppercase tracking-wider text-smoke">{t("სტარტი")}</div>
            </div>
            <div>
              <div className="tnum text-2xl font-bold md:text-3xl">
                {bestPlacement ? `#${bestPlacement}` : "—"}
              </div>
              <div className="text-xs uppercase tracking-wider text-smoke">{t("საუკეთესო")}</div>
            </div>
          </div>
        </div>
      </section>

      {/* ── current rankings ── */}
      <section className="mt-9 md:mt-14">
        <h2 className="heading-display text-xl md:text-2xl">{t("ჩემი რეიტინგი")}</h2>
        <div className="mt-3 grid gap-3 md:mt-4 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
          {rankings.map((r) => (
            <div key={r.id} className="rounded-lg border border-line bg-coal p-5">
              <div className="flex items-baseline gap-2">
                <span className="tnum text-3xl font-bold text-wine">#{r.position}</span>
                {r.prevPosition && r.prevPosition !== r.position && (
                  <span className={`tnum text-sm ${r.position < r.prevPosition ? "text-green-400" : "text-flame"}`}>
                    {r.position < r.prevPosition ? "▲" : "▼"}
                    {Math.abs(r.prevPosition - r.position)}
                  </span>
                )}
              </div>
              <div className="mt-2 text-sm">
                {CATEGORY_LABELS[r.ageCategory]} · {DISCIPLINE_LABELS[r.discipline]} ·{" "}
                {t(FORMAT_LABELS[r.format])}
              </div>
              <div className="tnum mt-1 text-sm text-smoke">{r.totalPoints}{" "}{t("ქულა")}</div>
            </div>
          ))}
          {rankings.length === 0 && (
            <p className="text-sm text-smoke">
              {t("რეიტინგში ჯერ არ ხართ — პირველი შეჯიბრების შემდეგ აქ გამოჩნდება.")}
            </p>
          )}
        </div>
      </section>

      {/* ── points breakdown ── */}
      <section className="mt-9 md:mt-14">
        <h2 className="heading-display text-xl md:text-2xl">{t("ქულების დეტალიზაცია")}</h2>
        <p className="mt-1 text-sm text-smoke">{t("მხოლოდ მოქმედი (12 თვის) ქულები.")}</p>
        <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-coal">
          {athlete.rankingPoints.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 p-3.5 text-sm md:gap-4 md:p-4">
              <div>
                <div className="font-medium">
                  {p.result.entry.event.competition.name}
                </div>
                <div className="tnum mt-0.5 text-xs text-smoke">
                  {fmtDate(p.earnedAt)}{" "}{t("· მოქმედებს")}{fmtDate(p.validUntil)}{t("-მდე")}
                </div>
              </div>
              <div className="tnum text-lg font-bold text-wine">+{p.points}</div>
            </li>
          ))}
          {athlete.rankingPoints.length === 0 && (
            <li className="p-4 text-sm text-smoke">{t("მოქმედი ქულები არ არის.")}</li>
          )}
        </ul>
      </section>

      {/* ── competition history ── */}
      <section className="mt-9 md:mt-14">
        <h2 className="heading-display text-xl md:text-2xl">{t("ტურნირების ისტორია")}</h2>
        <ul className="mt-3 space-y-3 md:hidden">
          {entries.map((e) => {
            const partner = e.partnership
              ? e.partnership.leaderId === athlete.id
                ? e.partnership.follower
                : e.partnership.leader
              : null;
            return (
              <li key={e.id} className="flex items-start gap-3 rounded-xl border border-line bg-coal p-3.5">
                <div className="min-w-0 flex-1">
                  <Link href={`/competitions/${e.event.competitionId}`} className="block text-[15px] font-bold leading-snug text-silver">
                    {e.event.competition.name}
                  </Link>
                  <div className="tnum mt-0.5 text-xs text-smoke">
                    {fmtDate(e.event.competition.startDate)} · {e.event.competition.city}
                  </div>
                  <div className="mt-1.5 text-xs text-smoke">
                    {CATEGORY_LABELS[e.ageCategorySnapshot]} · {DISCIPLINE_LABELS[e.event.discipline]}
                  </div>
                  <div className="mt-0.5 text-xs text-smoke">
                    {partner ? `${partner.firstName} ${partner.lastName}` : t("სოლო")}
                    {e.club?.name ? ` · ${e.club.name}` : ""}
                  </div>
                </div>
                <div className="tnum shrink-0 rounded-xl bg-wine/10 px-3 py-1.5 text-lg font-bold text-wine">
                  {e.result ? `#${e.result.placement}` : "—"}
                </div>
              </li>
            );
          })}
          {entries.length === 0 && (
            <li className="rounded-xl border border-line bg-coal p-4 text-center text-sm text-smoke">
              {t("შეჯიბრებებში ჯერ არ მიგიღიათ მონაწილეობა.")}
            </li>
          )}
        </ul>
        <div className="mt-6 hidden overflow-x-auto border-t border-line md:block">
          <table className="w-full text-sm">
            <thead className="bg-[#f8f8f8] text-left text-xs uppercase tracking-wider text-[#555] dark:bg-[#1a1a1a] dark:text-[#aaa]">
              <tr>
                <th className="px-6 py-4 font-bold">{t("შეჯიბრება")}</th>
                <th className="px-6 py-4 font-bold">{t("კატეგორია")}</th>
                <th className="px-6 py-4 font-bold">{t("პარტნიორი")}</th>
                <th className="px-6 py-4 font-bold">{t("კლუბი")}</th>
                <th className="px-6 py-4 text-right font-bold">{t("ადგილი")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {entries.map((e) => {
                const partner = e.partnership
                  ? e.partnership.leaderId === athlete.id
                    ? e.partnership.follower
                    : e.partnership.leader
                  : null;
                return (
                  <tr key={e.id} className="transition-colors hover:bg-coal">
                    <td className="px-6 py-4">
                      <Link
                        href={`/competitions/${e.event.competitionId}`}
                        className="font-bold text-silver hover:text-[#005eb8]"
                      >
                        {e.event.competition.name}
                      </Link>
                      <div className="tnum mt-1 text-xs text-smoke">
                        {fmtDate(e.event.competition.startDate)} · {e.event.competition.city}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-smoke">
                      {CATEGORY_LABELS[e.ageCategorySnapshot]} ·{" "}
                      {DISCIPLINE_LABELS[e.event.discipline]}
                    </td>
                    <td className="px-6 py-4 text-smoke">
                      {partner ? `${partner.firstName} ${partner.lastName}` : t("სოლო")}
                    </td>
                    <td className="px-6 py-4 text-smoke">{e.club?.name ?? "—"}</td>
                    <td className="tnum px-6 py-4 text-right text-lg font-bold">
                      {e.result ? `#${e.result.placement}` : "—"}
                    </td>
                  </tr>
                );
              })}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-smoke">
                    {t("შეჯიბრებებში ჯერ არ მიგიღიათ მონაწილეობა.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-5 md:mt-6">
          <Link href={`/athletes/${athlete.id}`} className="text-sm text-smoke hover:text-silver">
            {t("ჩემი საჯარო პროფილი →")}
          </Link>
        </div>
      </section>

      {/* ── athlete documents ── */}
      {athlete.documents.length > 0 && (
        <section className="mt-9 max-w-xl md:mt-14">
          <h2 className="heading-display text-xl md:text-2xl">{t("ჩემი დოკუმენტები")}</h2>
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-coal">
            {athlete.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-4 p-4 text-sm">
                <a href={d.url} target="_blank" className="font-medium hover:text-wine">{d.name}</a>
                <span className="tnum shrink-0 text-xs text-smoke">{fmtDate(d.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── account settings ── */}
      <section className="mt-9 max-w-md md:mt-14">
        <h2 className="heading-display text-xl md:text-2xl">{t("ანგარიშის პარამეტრები")}</h2>
        {pok && <p className="mt-3 text-sm text-green-400">{t("პაროლი შეიცვალა.")}</p>}
        {perror && (
          <p className="mt-3 text-sm text-flame">
            {perror === "wrong" ? t("მიმდინარე პაროლი არასწორია.") : t("ახალი პაროლი მინიმუმ 8 სიმბოლო.")}
          </p>
        )}
        <form action={changeOwnPassword} className="mt-4 space-y-4 rounded-lg border border-line bg-coal p-5">
          <div>
            <label className="text-xs uppercase tracking-wider text-smoke" htmlFor="current">
              {t("მიმდინარე პაროლი")}
            </label>
            <input
              id="current" name="current" type="password" required autoComplete="current-password"
              className="mt-1 w-full rounded-lg border border-line bg-transparent px-4 py-3 text-base outline-none transition-colors focus:border-[#005eb8]"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-smoke" htmlFor="next">
              {t("ახალი პაროლი")}
            </label>
            <input
              id="next" name="next" type="password" minLength={8} required autoComplete="new-password"
              className="mt-1 w-full rounded-lg border border-line bg-transparent px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#005eb8]"
            />
          </div>
          <button className="w-full rounded-full bg-[#005eb8] px-6 py-3 text-[15px] md:w-auto font-bold text-white transition-opacity hover:opacity-90">
            {t("შეცვლა")}
          </button>
        </form>
        <p className="mt-4 text-sm text-smoke">
          <Link className="underline" href="/privacy">{t("კონფიდენციალურობის პოლიტიკა")}</Link>
        </p>
      </section>

      <DeleteAccountSection tone="dark" isAthlete error={derror} />
    </div>
  );
}
