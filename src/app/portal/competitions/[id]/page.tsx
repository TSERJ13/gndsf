import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS, RESULT_ADMINS } from "@/lib/rbac";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  DISCIPLINE_LABELS,
  FORMAT_LABELS,
  fmtDate,
} from "@/lib/labels";
import { addEvent, addEntry, commitResults, publishCompetition } from "./actions";
import { TopturnierImport } from "./TopturnierImport";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";
import BackLink from "@/components/portal/BackLink";

export const dynamic = "force-dynamic";

export default async function CompetitionAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; detail?: string }>;
}) {
  const t = await getT();
  const user = await requireRole(REGISTRY_ADMINS);
  const canManage = (RESULT_ADMINS as string[]).includes(user.role);
  const { id } = await params;
  const { ok, error, detail } = await searchParams;

  const comp = await db.competition.findUnique({
    where: { id },
    include: {
      events: {
        orderBy: [{ ageCategory: "asc" }, { discipline: "asc" }],
        include: {
          entries: {
            include: {
              athlete: true,
              partnership: { include: { leader: true, follower: true } },
              club: true,
              result: true,
            },
          },
        },
      },
    },
  });
  if (!comp) notFound();

  const [couples, soloists] = await Promise.all([
    db.partnership.findMany({
      where: { endDate: null },
      include: { leader: true, follower: true },
      orderBy: { startDate: "desc" },
    }),
    db.athlete.findMany({ where: { isActive: true, status: "APPROVED" }, orderBy: { lastName: "asc" } }),
  ]);

  const input =
    "rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-[#8B1E0F]";

  return (
    <div>
      <BackLink href="/portal/competitions" label="შეჯიბრებები" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold leading-tight text-neutral-900">{comp.name}</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {t(comp.city)} · {fmtDate(comp.startDate, t.lang)} {t("· კოეფიციენტი ×")}{comp.pointsCoefficient}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {canManage && (
          <Link
            href={`/portal/competitions/${comp.id}/registration`}
            className="rounded-xl border border-[#8B1E0F]/30 bg-white px-4 py-2 text-sm font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F] hover:text-white"
          >
            {t("კატეგორიები და რეგისტრაცია")}
          </Link>
        )}
        {canManage && !comp.isPublished && (
          <form action={publishCompetition}>
            <input type="hidden" name="id" value={comp.id} />
            <button className="rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
              {t("გამოქვეყნება")}
            </button>
          </form>
        )}
        {comp.isPublished && (
          <span className="rounded bg-green-100 px-3 py-1.5 text-sm text-green-800">
            {t("გამოქვეყნებული")}
          </span>
        )}
        </div>
      </div>

      {ok === "committed" && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {t("შედეგები დაფიქსირდა — ეროვნული რეიტინგი ავტომატურად გადაითვალა.")}
        </p>
      )}
      {error === "tendance" && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {t("10 ცეკვა რეიტინგში მხოლოდ Adult წყვილებისთვისაა.")}
        </p>
      )}
      {error === "scoring" && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {t("ქულების დათვლა ვერ მოხერხდა:")} {t(detail || "შეამოწმეთ ადგილები.")}
        </p>
      )}

      {canManage && (
        <form
          action={addEvent}
          className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-neutral-200 bg-white shadow-sm p-4"
        >
          <input type="hidden" name="competitionId" value={comp.id} />
          <div>
            <label className="block text-xs uppercase tracking-wider text-neutral-500">{t("კატეგორია")}</label>
            <select name="ageCategory" className={`${input} mt-1`}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{t(CATEGORY_LABELS[c])}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-neutral-500">{t("პროგრამა")}</label>
            <select name="discipline" className={`${input} mt-1`}>
              <option value="LATIN">{t("ლათინური")}</option>
              <option value="STANDARD">{t("სტანდარტი")}</option>
              <option value="TEN_DANCE">{t("10 ცეკვა (Adult წყვილები)")}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-neutral-500">{t("ფორმატი")}</label>
            <select name="format" className={`${input} mt-1`}>
              <option value="COUPLE">{t("წყვილები")}</option>
              <option value="SOLO">{t("სოლო")}</option>
            </select>
          </div>
          <label className="flex items-center gap-2 pb-2 text-sm text-neutral-700">
            <input type="checkbox" name="sixDance" />
            {t("6 ცეკვა")} <span className="text-neutral-400">{t("(წყვილები)")}</span>
          </label>
          <button className="rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
            {t("ივენთის დამატება")}
          </button>
        </form>
      )}

      <div className="mt-8 space-y-8">
        {comp.events.map((ev) => (
          <section key={ev.id} className="rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3">
              <h2 className="text-[16px] font-bold text-neutral-900">
                {t(CATEGORY_LABELS[ev.ageCategory])} · {t(DISCIPLINE_LABELS[ev.discipline])} ·{" "}
                {t(FORMAT_LABELS[ev.format])}
                {ev.coupleCategory === "SIX_DANCE" && (
                  <span className="text-neutral-500"> {t("· 6 ცეკვა")}</span>
                )}
              </h2>
              {canManage && (
                <form action={addEntry} className="flex items-center gap-2">
                  <input type="hidden" name="eventId" value={ev.id} />
                  <select name="participant" className={input}>
                    {ev.format === "COUPLE"
                      ? couples.map((p) => (
                          <option key={p.id} value={`P:${p.id}`}>
                            {p.leader.firstName} {p.leader.lastName} · {p.follower.firstName} {p.follower.lastName}
                          </option>
                        ))
                      : soloists.filter((a) => a.gender === "FEMALE").map((a) => (
                          <option key={a.id} value={`A:${a.id}`}>
                            {a.firstName} {a.lastName} ({a.gid})
                          </option>
                        ))}
                  </select>
                  <button className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50">
                    {t("რეგისტრაცია")}
                  </button>
                </form>
              )}
            </header>

            {ev.entries.length === 0 ? (
              <p className="px-4 py-6 text-sm text-neutral-500">
                {t("მონაწილეები ჯერ არ არიან — დაარეგისტრირეთ ზემოთ.")}
              </p>
            ) : (
              <form action={commitResults}>
                <input type="hidden" name="eventId" value={ev.id} />
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wider text-neutral-500">
                    <tr className="border-b border-neutral-100">
                      <th className="px-4 py-2">{t("მონაწილე")}</th>
                      <th className="px-4 py-2">{t("კატეგორია (სნეფშოთი)")}</th>
                      <th className="px-4 py-2">{t("კლუბი (სნეფშოთი)")}</th>
                      <th className="w-28 px-4 py-2 text-right">{t("ადგილი")}</th>
                      <th className="w-24 px-4 py-2 text-right">
                        {t("ტური")} <span className="normal-case text-neutral-400">{t("(არჩ.)")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {ev.entries.map((e) => (
                      <tr key={e.id}>
                        <td className="px-4 py-2.5 font-medium">
                          {e.partnership
                            ? `${e.partnership.leader.firstName} ${e.partnership.leader.lastName} · ${e.partnership.follower.firstName} ${e.partnership.follower.lastName}`
                            : `${e.athlete?.firstName} ${e.athlete?.lastName}`}
                        </td>
                        <td className="px-4 py-2.5 text-neutral-600">
                          {t(CATEGORY_LABELS[e.ageCategorySnapshot])}
                        </td>
                        <td className="px-4 py-2.5 text-neutral-600">{clubDisplay(e.club) ?? "—"}</td>
                        <td className="px-4 py-2.5 text-right">
                          {canManage ? (
                            <input
                              type="number"
                              name={`placement_${e.id}`}
                              min={1}
                              defaultValue={e.result?.placement ?? ""}
                              className={`${input} w-20 text-right tabular-nums`}
                            />
                          ) : (
                            <span className="tabular-nums">{e.result?.placement ?? "—"}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {canManage ? (
                            <input
                              type="number"
                              name={`roundsReached_${e.id}`}
                              min={1}
                              defaultValue={e.result?.roundsReached ?? ""}
                              className={`${input} w-16 text-right tabular-nums`}
                            />
                          ) : (
                            <span className="tabular-nums">{e.result?.roundsReached ?? "—"}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {canManage && (
                  <div className="flex justify-end border-t border-neutral-100 px-4 py-3">
                    <button className="rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
                      {t("შედეგების დაფიქსირება და რეიტინგის გადათვლა")}
                    </button>
                  </div>
                )}
              </form>
            )}
            {canManage && ev.entries.length > 0 && <TopturnierImport eventId={ev.id} />}
          </section>
        ))}
        {comp.events.length === 0 && (
          <p className="text-sm text-neutral-500">{t("ივენთები ჯერ არ არის დამატებული.")}</p>
        )}
      </div>
    </div>
  );
}
