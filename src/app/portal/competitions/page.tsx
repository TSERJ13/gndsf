import Select from "@/components/Select";
import PageTitle from "@/components/portal/PageTitle";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS, can } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { createCompetition, rescoreAllAction } from "./actions";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("შეჯიბრებები · ადმინი") };
}

const TYPE_LABELS: Record<string, string> = {
  REGIONAL: "რეგიონული (×0.8)",
  NATIONAL: "ეროვნული (×1.0)",
  INTERNATIONAL: "საერთაშორისო (×1.5)",
};

export default async function AdminCompetitions({
  searchParams,
}: {
  searchParams: Promise<{ rescored?: string; ok?: string }>;
}) {
  const t = await getT();
  const { rescored, ok } = await searchParams;
  const user = await requireRole(REGISTRY_ADMINS);
  const canManage = can(user, "COMPETITION_RESULT_MANAGE");

  const comps = await db.competition.findMany({
    orderBy: { startDate: "desc" },
    include: { _count: { select: { events: true } } },
  });

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle icon={Trophy}>{t("შეჯიბრებები")}</PageTitle>
        {(user.role === "SUPER_ADMIN" || user.role === "PRESIDENT" || user.role === "VICE_PRESIDENT") && (
          <form action={rescoreAllAction}>
            <button className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-[13px] font-semibold hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
              {t("ყველა ქულის გადათვლა")}
            </button>
          </form>
        )}
      </div>
      {ok === "deleted" && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{t("შეჯიბრება წაიშალა.")}</p>
      )}
      {rescored && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {t("გადაითვალა:")} {rescored.split("-")[0]} {t("ივენთი,")} {rescored.split("-")[1]} {t("შედეგი. რეიტინგი განახლდა.")}
        </p>
      )}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ul className="h-fit divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {comps.map((c) => (
            <li key={c.id}>
              <Link
                href={`/portal/competitions/${c.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-neutral-50"
              >
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-semibold text-neutral-900">{c.name}</div>
                  <div className="mt-0.5 text-[12.5px] text-neutral-500">
                    {t(c.city)} · {fmtDate(c.startDate, t.lang)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-600">
                    {(t(TYPE_LABELS[c.type] ?? c.type)).split(" (")[0]}
                  </span>
                  <span className="text-[12px] tabular-nums text-neutral-500">{c._count.events} {t("ივენთი")}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${c.isPublished ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                    {c.isPublished ? t("გამოქვეყნებული") : t("დრაფტი")}
                  </span>
                </div>
              </Link>
            </li>
          ))}
          {comps.length === 0 && (
            <li className="px-4 py-6 text-sm text-neutral-500">{t("შეჯიბრებები ჯერ არ არის.")}</li>
          )}
        </ul>

        {canManage && (
          <form action={createCompetition} className="h-fit rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
            <h2 className="text-[16px] font-bold text-neutral-900">{t("ახალი შეჯიბრება")}</h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className={label} htmlFor="name">{t("დასახელება")}</label>
                <input id="name" name="name" required className={input} />
              </div>
              <div>
                <label className={label} htmlFor="city">{t("ქალაქი")}</label>
                <input id="city" name="city" required className={input} />
              </div>
              <div>
                <label className={label} htmlFor="startDate">{t("თარიღი")}</label>
                <input id="startDate" name="startDate" type="date" required className={input} />
              </div>
              <div>
                <label className={label} htmlFor="type">{t("ტიპი")}</label>
                <Select id="type" name="type" className={input}>
                  <option value="NATIONAL">{t(TYPE_LABELS.NATIONAL)}</option>
                  <option value="REGIONAL">{t(TYPE_LABELS.REGIONAL)}</option>
                  <option value="INTERNATIONAL">{t(TYPE_LABELS.INTERNATIONAL)}</option>
                </Select>
              </div>
              <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#741909]">
                {t("შექმნა")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
