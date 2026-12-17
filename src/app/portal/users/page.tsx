import PageTitle from "@/components/portal/PageTitle";
import { UserCog } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { createStaffUser, toggleUserActive, resetUserPassword } from "./actions";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("მომხმარებლები · ადმინი") };
}

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "სუპერადმინი",
  PRESIDENT: "პრეზიდენტი",
  VICE_PRESIDENT: "ვიცე-პრეზიდენტი",
  GENERAL_SECRETARY: "გენ. მდივანი",
  REGIONAL_REP: "რეგიონული წარმ.",
  CLUB_MANAGER: "კლუბის მენეჯერი",
  SEMINAR_ORGANIZER: "ორგანიზატორი",
  ATHLETE: "სპორტსმენი",
};

const MSG: Record<string, string> = {
  created: "ანგარიში შეიქმნა — მომხმარებელს უკვე შეუძლია შესვლა.",
  toggled: "სტატუსი შეიცვალა.",
  reset: "პაროლი გადაყენდა — გადაეცით მომხმარებელს.",
};

const ERR: Record<string, string> = {
  fields: "შეავსეთ ყველა ველი — პაროლი მინიმუმ 8 სიმბოლო.",
  club: "კლუბის მენეჯერებს კლუბი აურჩიეთ.",
  exists: "ამ ელფოსტით ანგარიში უკვე არსებობს.",
  self: "საკუთარი ანგარიშის გათიშვა შეუძლებელია.",
  lastadmin: "ეს ბოლო აქტიური სუპერადმინია — ჯერ სხვას მიანიჭეთ როლი.",
  shortpass: "ახალი პაროლი მინიმუმ 8 სიმბოლო უნდა იყოს.",
};

export default async function AdminUsers({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; ok?: string; error?: string }>;
}) {
  const t = await getT();
  await requireRole(["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT"]);
  const { tab = "admin", ok, error } = await searchParams;

  const [users, clubs] = await Promise.all([
    db.user.findMany({
      include: {
        club: true,
        athlete: {
          include: {
            clubMemberships: {
              where: { endDate: null },
              include: { club: true },
            },
          },
        },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
    db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);

  // Partition users into 3 categories
  const adminUsers = users.filter((u) =>
    ["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT", "GENERAL_SECRETARY", "REGIONAL_REP", "SEMINAR_ORGANIZER"].includes(
      u.role,
    ),
  );

  const clubManagerUsers = users.filter((u) => u.role === "CLUB_MANAGER");

  const athleteUsers = users.filter((u) => u.role === "ATHLETE");

  // Group club managers by club
  const clubManagersByClub: Record<string, typeof clubManagerUsers> = {};
  for (const u of clubManagerUsers) {
    const clubName = clubDisplay(u.club) || t("დაუმოწმებელი სტუდია");
    if (!clubManagersByClub[clubName]) clubManagersByClub[clubName] = [];
    clubManagersByClub[clubName].push(u);
  }

  // Group athletes by club
  const athletesByClub: Record<string, typeof athleteUsers> = {};
  for (const u of athleteUsers) {
    const activeClubName = clubDisplay(u.athlete?.clubMemberships?.[0]?.club) || t("უატრიბუტო / კლუბის გარეშე");
    if (!athletesByClub[activeClubName]) athletesByClub[activeClubName] = [];
    athletesByClub[activeClubName].push(u);
  }

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <PageTitle icon={UserCog}>{t("მომხმარებლები")}</PageTitle>
          <p className="mt-1 text-sm text-neutral-500">
            {t("ფედერაციის ადმინისტრაციის, სტუდიების მენეჯერებისა და სპორტსმენების ანგარიშები.")}
          </p>
        </div>
      </div>

      {ok && MSG[ok] && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {t(MSG[ok])}
        </p>
      )}
      {error && ERR[error] && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {t(ERR[error])}
        </p>
      )}

      {/* Tabs Header with Clean SVG Icons */}
      <div className="mt-6 flex border-b border-neutral-200 text-sm font-medium">
        <Link
          href="/portal/users?tab=admin"
          className={`flex items-center gap-2 px-5 py-3 border-b-2 transition-colors ${
            tab === "admin"
              ? "border-[#8B1E0F] text-[#8B1E0F] font-bold"
              : "border-transparent text-neutral-500 hover:text-neutral-900"
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <span>{t("ფედერაციის ადმინისტრაცია (")}{adminUsers.length})</span>
        </Link>
        <Link
          href="/portal/users?tab=clubs"
          className={`flex items-center gap-2 px-5 py-3 border-b-2 transition-colors ${
            tab === "clubs"
              ? "border-[#8B1E0F] text-[#8B1E0F] font-bold"
              : "border-transparent text-neutral-500 hover:text-neutral-900"
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m0 0h5m-5 0V12m0 0h5m-5 0H7" />
          </svg>
          <span>{t("სტუდიები / კლუბები (")}{clubManagerUsers.length})</span>
        </Link>
        <Link
          href="/portal/users?tab=athletes"
          className={`flex items-center gap-2 px-5 py-3 border-b-2 transition-colors ${
            tab === "athletes"
              ? "border-[#8B1E0F] text-[#8B1E0F] font-bold"
              : "border-transparent text-neutral-500 hover:text-neutral-900"
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          <span>{t("სპორტსმენები სტუდიების მიხედვით (")}{athleteUsers.length})</span>
        </Link>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
        {/* Main Content Area */}
        <div className="space-y-6">
          {/* TAB 1: ADMINISTRATION */}
          {tab === "admin" && (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
              <div className="bg-neutral-50 px-4 py-3 border-b border-neutral-200 font-semibold text-neutral-700 flex items-center gap-2">
                <svg className="w-4 h-4 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span>{t("ფედერაციის ადმინისტრაციული პერსონალი")}</span>
              </div>
              <table className="w-full text-sm">
                <thead className="border-b border-neutral-200 text-left text-xs uppercase tracking-wider text-neutral-500">
                  <tr>
                    <th className="px-4 py-3">{t("მომხმარებელი")}</th>
                    <th className="px-4 py-3">{t("როლი")}</th>
                    <th className="px-4 py-3">{t("მოქმედება")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {adminUsers.map((u) => (
                    <tr key={u.id} className={u.isActive ? "" : "opacity-50"}>
                      <td className="px-4 py-3">
                        <div className="font-medium">{u.name}</div>
                        <div className="text-xs text-neutral-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        <span className="inline-block rounded bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-800">
                          {t(ROLE_LABELS[u.role])}
                        </span>
                        {u.region && <div className="mt-1 text-xs text-neutral-400">{t("რეგიონი:")} {u.region}</div>}
                        {!u.isActive && (
                          <span className="ml-2 inline-block rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700">
                            {t("გათიშული")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <form action={toggleUserActive}>
                            <input type="hidden" name="id" value={u.id} />
                            <button className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs hover:bg-neutral-50">
                              {u.isActive ? t("გათიშვა") : t("ჩართვა")}
                            </button>
                          </form>
                          <form action={resetUserPassword} className="flex items-center gap-1">
                            <input type="hidden" name="id" value={u.id} />
                            <input
                              name="password"
                              type="text"
                              minLength={8}
                              required
                              placeholder={t("ახალი პაროლი")}
                              className="w-28 rounded-lg border border-neutral-300 px-2 py-1 text-xs outline-none focus:border-[#8B1E0F]"
                            />
                            <button className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs hover:bg-neutral-50">
                              {t("გადაყენება")}
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {adminUsers.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-neutral-500">
                        {t("ადმინისტრაციული ანგარიშები არ მოიძებნა.")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: STUDIOS / CLUBS MANAGERS (Grouped by Studio) */}
          {tab === "clubs" && (
            <div className="space-y-6">
              {Object.keys(clubManagersByClub).length === 0 && (
                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-8 text-center text-neutral-500">
                  {t("სტუდიების/კლუბების მენეჯერების ანგარიშები ჯერ არ არის შექმნილი.")}
                </div>
              )}
              {Object.entries(clubManagersByClub).map(([clubName, managers]) => (
                <div key={clubName} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                  <div className="bg-[#8B1E0F]/5 px-4 py-3 border-b border-neutral-200 font-bold text-[#8B1E0F] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-[#8B1E0F]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5m0 0h5m-5 0V12m0 0h5m-5 0H7" />
                      </svg>
                      <span>{t("ცეკვის სტუდია:")} {clubName}</span>
                    </div>
                    <span className="text-xs bg-white border border-[#8B1E0F]/20 px-2 py-0.5 rounded text-neutral-600">
                      {managers.length} {t("მენეჯერი")}
                    </span>
                  </div>
                  <table className="w-full text-sm">
                    <thead className="border-b border-neutral-200 text-left text-xs uppercase tracking-wider text-neutral-500">
                      <tr>
                        <th className="px-4 py-3">{t("მენეჯერი")}</th>
                        <th className="px-4 py-3">{t("სტატუსი")}</th>
                        <th className="px-4 py-3">{t("მოქმედება")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {managers.map((u) => (
                        <tr key={u.id} className={u.isActive ? "" : "opacity-50"}>
                          <td className="px-4 py-3">
                            <div className="font-medium">{u.name}</div>
                            <div className="text-xs text-neutral-500">{u.email}</div>
                          </td>
                          <td className="px-4 py-3 text-neutral-600">
                            {u.isActive ? (
                              <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
                                {t("აქტიური")}
                              </span>
                            ) : (
                              <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">
                                {t("გათიშული")}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <form action={toggleUserActive}>
                                <input type="hidden" name="id" value={u.id} />
                                <button className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs hover:bg-neutral-50">
                                  {u.isActive ? t("გათიშვა") : t("ჩართვა")}
                                </button>
                              </form>
                              <form action={resetUserPassword} className="flex items-center gap-1">
                                <input type="hidden" name="id" value={u.id} />
                                <input
                                  name="password"
                                  type="text"
                                  minLength={8}
                                  required
                                  placeholder={t("ახალი პაროლი")}
                                  className="w-28 rounded-lg border border-neutral-300 px-2 py-1 text-xs outline-none focus:border-[#8B1E0F]"
                                />
                                <button className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs hover:bg-neutral-50">
                                  {t("გადაყენება")}
                                </button>
                              </form>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: ATHLETES GROUPED BY STUDIO */}
          {tab === "athletes" && (
            <div className="space-y-6">
              {Object.keys(athletesByClub).length === 0 && (
                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-8 text-center text-neutral-500">
                  {t("სპორტსმენების კაბინეტების ანგარიშები ჯერ არ არის შექმნილი.")}
                </div>
              )}
              {Object.entries(athletesByClub).map(([clubName, athletesList]) => (
                <div key={clubName} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                  <div className="bg-neutral-100 px-4 py-3 border-b border-neutral-200 font-bold text-neutral-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                      <span>{t("ცეკვის სტუდია:")} {clubName}</span>
                    </div>
                    <span className="text-xs bg-white border border-neutral-300 px-2 py-0.5 rounded text-neutral-600">
                      {athletesList.length} {t("სპორტსმენი")}
                    </span>
                  </div>
                  <table className="w-full text-sm">
                    <thead className="border-b border-neutral-200 text-left text-xs uppercase tracking-wider text-neutral-500">
                      <tr>
                        <th className="px-4 py-3">{t("სპორტსმენი")}</th>
                        <th className="px-4 py-3">GID / ID</th>
                        <th className="px-4 py-3">{t("მოქმედება")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {athletesList.map((u) => (
                        <tr key={u.id} className={u.isActive ? "" : "opacity-50"}>
                          <td className="px-4 py-3">
                            <div className="font-medium">{u.name}</div>
                            <div className="text-xs text-neutral-500">{u.email}</div>
                          </td>
                          <td className="px-4 py-3 text-neutral-600 font-mono text-xs">
                            {u.athlete?.gid ?? "—"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <form action={toggleUserActive}>
                                <input type="hidden" name="id" value={u.id} />
                                <button className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs hover:bg-neutral-50">
                                  {u.isActive ? t("გათიშვა") : t("ჩართვა")}
                                </button>
                              </form>
                              <form action={resetUserPassword} className="flex items-center gap-1">
                                <input type="hidden" name="id" value={u.id} />
                                <input
                                  name="password"
                                  type="text"
                                  minLength={8}
                                  required
                                  placeholder={t("ახალი პაროლი")}
                                  className="w-28 rounded-lg border border-neutral-300 px-2 py-1 text-xs outline-none focus:border-[#8B1E0F]"
                                />
                                <button className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs hover:bg-neutral-50">
                                  {t("გადაყენება")}
                                </button>
                              </form>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Sidebar: Create New Account */}
        <form action={createStaffUser} className="h-fit rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("ახალი თანამშრომელი")}</h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className={label} htmlFor="u-name">{t("სახელი და გვარი")}</label>
              <input id="u-name" name="name" required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="u-email">{t("ელფოსტა")}</label>
              <input id="u-email" name="email" type="email" required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="u-role">{t("როლი")}</label>
              <select id="u-role" name="role" required className={input}>
                <option value="GENERAL_SECRETARY">{t("გენერალური მდივანი")}</option>
                <option value="PRESIDENT">{t("პრეზიდენტი")}</option>
                <option value="VICE_PRESIDENT">{t("ვიცე-პრეზიდენტი")}</option>
                <option value="REGIONAL_REP">{t("რეგიონული წარმომადგენელი")}</option>
                <option value="CLUB_MANAGER">{t("კლუბის მენეჯერი")}</option>
                <option value="SEMINAR_ORGANIZER">{t("ორგანიზატორი (მხოლოდ თავისი სემინარი / ტურნირი)")}</option>
              </select>
            </div>
            <div>
              <label className={label} htmlFor="u-club">{t("კლუბი (მენეჯერისთვის)")}</label>
              <select id="u-club" name="clubId" className={input}>
                <option value="">—</option>
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="u-region">{t("რეგიონი (წარმომადგენლისთვის)")}</label>
              <input id="u-region" name="region" className={input} />
            </div>
            <div>
              <label className={label} htmlFor="u-pass">{t("დროებითი პაროლი")}</label>
              <input id="u-pass" name="password" type="text" minLength={8} required className={input} />
            </div>
            <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
              {t("ანგარიშის შექმნა")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
