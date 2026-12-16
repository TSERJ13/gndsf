import PageTitle from "@/components/portal/PageTitle";
import { ArrowLeftRight } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser, clubScope, REGISTRY_ADMINS } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { fmtDate } from "@/lib/labels";
import { requestTransfer, approveTransfer, rejectTransfer } from "./actions";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ტრანსფერები · პორტალი") };
}

export default async function TransfersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const t = await getT();
  const user = await requireUser();
  const scope = clubScope(user);
  const isRegistryAdmin = REGISTRY_ADMINS.includes(user.role);
  if (!isRegistryAdmin && user.role !== "CLUB_MANAGER") {
    redirect("/portal");
  }

  const { ok, error } = await searchParams;

  const whereClause = scope
    ? { OR: [{ fromClubId: scope.clubId }, { toClubId: scope.clubId }] }
    : {};

  const requests = await db.clubTransferRequest.findMany({
    where: whereClause,
    include: {
      athlete: true,
      fromClub: true,
      toClub: true,
      requestedBy: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const pending = requests.filter((r) => r.status === "PENDING");
  const history = requests.filter((r) => r.status !== "PENDING").slice(0, 20);

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";

  return (
    <div>
      <PageTitle icon={ArrowLeftRight}>{t("ტრანსფერები")}</PageTitle>
      <p className="mt-1 text-sm text-neutral-500">
        {t("მოითხოვეთ სპორტსმენის გადმოსვლა თქვენს კლუბში GID ნომრის მითითებით.")}
      </p>

      {ok && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {ok === "requested" && t("მოთხოვნა გაიგზავნა.")}
          {ok === "approved" && t("ტრანსფერი დადასტურდა.")}
          {ok === "rejected" && t("ტრანსფერი უარყოფილია.")}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error === "not_found" && t("სპორტსმენი ამ GID-ით ვერ მოიძებნა.")}
          {error === "already_in_club" && t("სპორტსმენი უკვე ამ კლუბშია.")}
          {error === "pending_exists" && t("ამ სპორტსმენზე ტრანსფერის მოთხოვნა უკვე არსებობს.")}
          {error === "unauthorized" && t("თქვენ არ გაქვთ ამ მოქმედების უფლება.")}
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <h2 className="text-[13px] font-bold text-neutral-500">
            {t("მიმდინარე მოთხოვნები (")}{pending.length})
          </h2>
          <ul className="mt-3 divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm">
            {pending.map((r) => {
              const canApprove = isRegistryAdmin || (scope && scope.clubId === r.fromClubId);
              return (
                <li key={r.id} className="px-4 py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-medium">
                        {r.athlete.firstName} {r.athlete.lastName} ({r.athlete.gid})
                      </span>
                      <p className="mt-1 text-xs text-neutral-500">
                        {r.fromClub ? r.fromClub.name : t("უკლუბო")} ➔ {r.toClub.name}
                      </p>
                    </div>
                    {canApprove ? (
                      <div className="flex gap-2">
                        <form action={approveTransfer}>
                          <input type="hidden" name="id" value={r.id} />
                          <button className="rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700">
                            {t("დადასტურება")}
                          </button>
                        </form>
                        <form action={rejectTransfer}>
                          <input type="hidden" name="id" value={r.id} />
                          <button className="rounded border border-red-200 px-3 py-1 text-xs text-red-700 hover:bg-red-50">
                            {t("უარყოფა")}
                          </button>
                        </form>
                      </div>
                    ) : (
                      <span className="rounded bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
                        {t("მოლოდინში")}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
            {pending.length === 0 && (
              <li className="px-4 py-6 text-sm text-neutral-500">{t("აქტიური მოთხოვნები არ არის.")}</li>
            )}
          </ul>

          <h2 className="mt-8 text-[13px] font-bold text-neutral-400">
            {t("ისტორია")}
          </h2>
          <ul className="mt-3 divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm opacity-80">
            {history.map((r) => (
              <li key={r.id} className="px-4 py-3 text-sm">
                <div className="flex justify-between items-center">
                  <div>
                    {r.athlete.firstName} {r.athlete.lastName}
                    <span className="ml-2 text-xs text-neutral-500">
                      {r.fromClub ? r.fromClub.name : t("უკლუბო")} ➔ {r.toClub.name}
                    </span>
                  </div>
                  <span className={`text-xs font-medium ${r.status === "APPROVED" ? "text-green-600" : "text-red-600"}`}>
                    {r.status === "APPROVED" ? t("დადასტურდა") : t("უარყოფილია")}
                  </span>
                </div>
                <div className="mt-1 text-xs text-neutral-400">{fmtDate(r.updatedAt, t.lang)}</div>
              </li>
            ))}
            {history.length === 0 && (
              <li className="px-4 py-6 text-sm text-neutral-500">{t("ისტორია ცარიელია.")}</li>
            )}
          </ul>
        </div>

        <form action={requestTransfer} className="h-fit rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("მოთხოვნის გაგზავნა")}</h2>
          <p className="mt-1 text-xs text-neutral-500">
            {t("შეიყვანეთ სპორტსმენის GID ნომერი, რომლის გადმოსვლაც გსურთ თქვენს კლუბში.")}
          </p>
          <div className="mt-4 space-y-3">
            <div>
              <label className="text-xs uppercase tracking-wider text-neutral-500" htmlFor="gid">
                {t("სპორტსმენის GID")}
              </label>
              <input 
                type="text" 
                id="gid" 
                name="gid" 
                placeholder={t("მაგ: 1234")} 
                required 
                className={input} 
              />
            </div>
            {isRegistryAdmin && (
              <div>
                <label className="text-xs uppercase tracking-wider text-neutral-500" htmlFor="toClubId">
                  {t("მიმღები კლუბი (ადმინი)")}
                </label>
                <input 
                  type="text" 
                  id="toClubId" 
                  name="toClubId" 
                  placeholder="Club ID" 
                  className={input} 
                />
              </div>
            )}
            <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#741909]">
              {t("მოთხოვნა")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
