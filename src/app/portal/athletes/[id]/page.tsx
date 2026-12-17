import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff, can } from "@/lib/rbac";
import { fmtDate, CATEGORY_LABELS, categoryFor } from "@/lib/labels";
import { requestAthleteEdit, updateAthleteDirectly } from "./actions";
import DeleteAthleteButton from "./DeleteAthleteButton";
import RegistrationPanel from "./RegistrationPanel";
import { COUNTRY_KA } from "@/lib/countries";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";
import BackLink from "@/components/portal/BackLink";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ათლეტის პროფილი") };
}

const REGISTRY = ["SUPER_ADMIN", "PRESIDENT", "GENERAL_SECRETARY"];

export default async function AthleteProfile({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const t = await getT();
  const user = await requireStaff();
  const { id } = await params;
  const sp = await searchParams;
  const { ok, error } = sp;

  const athlete = await db.athlete.findUnique({
    where: { id },
    include: {
      clubMemberships: { where: { endDate: null }, include: { club: true } },
      user: { select: { id: true } },
    },
  });
  if (!athlete) notFound();

  // Check permissions
  const isRegistry = REGISTRY.includes(user.role);
  if (!isRegistry) {
    const allowed =
      user.role === "CLUB_MANAGER" &&
      athlete.clubMemberships.some((m) => m.clubId === user.clubId);
    if (!allowed) redirect("/portal/athletes");
  }

  // Check if there is an active pending request
  const pendingRequest = await db.athleteEditRequest.findFirst({
    where: { athleteId: id, status: "PENDING" },
  });

  const canDelete = ["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT"].includes(user.role);

  return (
    <div className="max-w-6xl">
      <BackLink href="/portal/athletes" label="ათლეტები" />
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/portal/athletes"
          aria-label={t("ათლეტები")}
          title={t("ათლეტები")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-700 transition-colors hover:border-[#8B1E0F] hover:text-[#8B1E0F]"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </Link>
        <h1 className="text-[22px] font-bold leading-tight text-neutral-900">{athlete.firstName} {athlete.lastName}</h1>
        <span className="rounded-full bg-neutral-100 px-2.5 py-1 font-mono text-[12px] font-bold tracking-wider text-neutral-600">{athlete.gid}</span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {/* Left Column: Current Details */}
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <div className="flex items-center gap-4 border-b border-neutral-100 p-5">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-neutral-200 bg-neutral-100 text-[22px] font-bold text-neutral-400">
                {athlete.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={athlete.photoUrl} alt="" className="h-full w-full object-cover object-top" />
                ) : (
                  (athlete.firstName[0] ?? "") + (athlete.lastName[0] ?? "")
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[18px] font-bold text-neutral-900">{athlete.firstName} {athlete.lastName}</div>
                <div className="truncate text-[14px] text-neutral-500">{[athlete.firstNameEn, athlete.lastNameEn].filter(Boolean).join(" ") || "—"}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="rounded-full bg-[#8B1E0F]/10 px-2.5 py-0.5 text-[12px] font-bold text-[#8B1E0F]">{t(CATEGORY_LABELS[categoryFor(athlete.birthDate)])}</span>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[12px] font-medium text-neutral-600">{clubDisplay(athlete.clubMemberships[0]?.club) ?? "—"}</span>
                </div>
              </div>
            </div>
            <dl className="divide-y divide-neutral-100 px-5">
              <div className="flex items-start justify-between gap-6 py-3 text-[14px]">
                <dt className="shrink-0 text-neutral-500">{t("დაბადების თარიღი")}</dt>
                <dd className="text-right font-medium text-neutral-900">{fmtDate(athlete.birthDate, t.lang)}</dd>
              </div>
              <div className="flex items-start justify-between gap-6 py-3 text-[14px]">
                <dt className="shrink-0 text-neutral-500">{t("სქესი")}</dt>
                <dd className="text-right font-medium text-neutral-900">{athlete.gender === "MALE" ? t("მამრობითი") : t("მდედრობითი")}</dd>
              </div>
              <div className="flex items-start justify-between gap-6 py-3 text-[14px]">
                <dt className="shrink-0 text-neutral-500">{t("მოქალაქეობა")}</dt>
                <dd className="text-right font-medium text-neutral-900">{athlete.citizenship ? COUNTRY_KA[athlete.citizenship] ?? athlete.citizenship : "—"}</dd>
              </div>
              <div className="flex items-start justify-between gap-6 py-3 text-[14px]">
                <dt className="shrink-0 text-neutral-500">{athlete.citizenship && athlete.citizenship !== "GE" ? t("პირადობა / პასპორტი") : t("პირადი ნომერი")}</dt>
                <dd className="text-right font-medium text-neutral-900">{athlete.personalNumber ?? "—"}</dd>
              </div>
              <div className="flex items-start justify-between gap-6 py-3 text-[14px]">
                <dt className="shrink-0 text-neutral-500">{athlete.parentName ? t("საკონტაქტო (მშობელი)") : t("საკონტაქტო")}</dt>
                <dd className="text-right font-medium text-neutral-900">{[athlete.parentName, athlete.parentPhone ?? athlete.phone, athlete.parentEmail ?? athlete.email].filter(Boolean).join(" · ") || "—"}</dd>
              </div>
            </dl>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <div>
              <h2 className="text-[16px] font-bold text-neutral-900">{t("დოკუმენტები")}</h2>
              <p className="mt-1 text-sm text-neutral-500">{t("პირადობის და სხვა საბუთების მართვა")}</p>
            </div>
            <Link
              href={`/portal/athletes/${athlete.id}/documents`}
              className="shrink-0 rounded-lg border border-[#8B1E0F] px-5 py-2 text-sm font-bold text-[#8B1E0F] transition hover:bg-[#8B1E0F] hover:text-white"
            >
              {t("ნახვა")}
            </Link>
          </div>
        </div>

        {/* Right Column: status, actions, edit */}
        <div className="space-y-4">
          <RegistrationPanel
            athlete={athlete}
            params={sp}
            canApprove={can(user, "ATHLETE_APPROVE")}
            canEditPending={
              can(user, "ATHLETE_MANAGE_ALL") ||
              (can(user, "ATHLETE_MANAGE_OWN_CLUB") && athlete.clubMemberships.some((m) => m.clubId === user.clubId))
            }
            canInvite={can(user, "ATHLETE_MANAGE_ALL")}
            hasAccount={!!athlete.user}
          />
          <div className={`rounded-xl border border-neutral-200 bg-white shadow-sm p-6 ${athlete.status !== "APPROVED" && !canDelete ? "hidden" : ""}`}>
            <details className={athlete.status === "APPROVED" ? "" : "hidden"} open={!!ok || !!error}>
            <summary className="cursor-pointer text-lg font-semibold text-neutral-900">{t("მონაცემების რედაქტირება")}</summary>
            <p className="mt-2 text-sm text-neutral-500 leading-relaxed">
              {t("სახელის ან გვარის შესაცვლელად გთხოვთ გააგზავნოთ მოთხოვნა. მოთხოვნას განიხილავს ფედერაციის ადმინისტრაცია.")}
            </p>

            {ok === "requested" && (
              <div className="mt-4 rounded bg-green-50 px-3 py-2 text-sm text-green-800 border border-green-200">
                {t("მოთხოვნა წარმატებით გაიგზავნა!")}
              </div>
            )}
            
            {ok === "updated" && (
              <div className="mt-4 rounded bg-green-50 px-3 py-2 text-sm text-green-800 border border-green-200">
                {t("მონაცემები წარმატებით განახლდა!")}
              </div>
            )}
            
            {error && (
              <div className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-800 border border-red-200">
                {t("შეცდომა! გთხოვთ შეავსოთ ველები სწორად.")}
              </div>
            )}

            {pendingRequest && !isRegistry ? (
              <div className="mt-6 rounded-lg bg-orange-50 p-4 border border-orange-200">
                <h3 className="font-semibold text-orange-900">{t("მოთხოვნა განხილვაშია")}</h3>
                <p className="mt-1 text-sm text-orange-800">
                  {t("მოთხოვნილია მონაცემების შეცვლა:")}<br/>
                  <b>{pendingRequest.firstName} {pendingRequest.lastName}</b>
                  {pendingRequest.birthDate && (
                    <>
                      <br/>{t("დაბადების თარიღი:")} <b>{fmtDate(pendingRequest.birthDate, t.lang)}</b>
                    </>
                  )}
                </p>
              </div>
            ) : (
              <form action={isRegistry ? updateAthleteDirectly : requestAthleteEdit} className="mt-6 space-y-4">
                <input type="hidden" name="athleteId" value={athlete.id} />
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-neutral-700" htmlFor="firstName">
                      {t("სახელი")}
                    </label>
                    <input
                      id="firstName"
                      name="firstName"
                      type="text"
                      defaultValue={athlete.firstName}
                      required
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-neutral-700" htmlFor="lastName">
                      {t("გვარი")}
                    </label>
                    <input
                      id="lastName"
                      name="lastName"
                      type="text"
                      defaultValue={athlete.lastName}
                      required
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-neutral-700" htmlFor="firstNameEn">
                      {t("სახელი (ENG)")}
                    </label>
                    <input
                      id="firstNameEn"
                      name="firstNameEn"
                      type="text"
                      defaultValue={athlete.firstNameEn || ""}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-neutral-700" htmlFor="lastNameEn">
                      {t("გვარი (ENG)")}
                    </label>
                    <input
                      id="lastNameEn"
                      name="lastNameEn"
                      type="text"
                      defaultValue={athlete.lastNameEn || ""}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-neutral-700" htmlFor="birthDate">
                    {t("დაბადების თარიღი")}
                  </label>
                  <input
                    id="birthDate"
                    name="birthDate"
                    type="date"
                    defaultValue={athlete.birthDate.toISOString().split('T')[0]}
                    required
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]"
                  />
                </div>

                <button
                  type="submit"
                  className="mt-6 w-full rounded-xl bg-[#8B1E0F] py-2.5 text-sm font-semibold text-white transition hover:bg-[#741909]"
                >
                  {isRegistry ? t("ცვლილებების შენახვა") : t("მოთხოვნის გაგზავნა")}
                </button>
              </form>
            )}

            </details>

            {/* Delete button below the form for Admins */}
            {canDelete && (
              <div className={athlete.status === "APPROVED" ? "mt-6 pt-6 border-t border-red-100" : ""}>
                <h3 className="text-sm font-semibold text-red-900 mb-2">{t("სპორტსმენის წაშლა")}</h3>
                <p className="text-xs text-red-700 mb-4">{t("თუ სპორტსმენი შეცდომით დაემატა სისტემაში.")}</p>
                <DeleteAthleteButton athleteId={athlete.id} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
