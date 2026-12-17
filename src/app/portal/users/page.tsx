import Select from "@/components/Select";
import PageTitle from "@/components/portal/PageTitle";
import { UserPlus, ChevronDown, KeyRound, Power, UserCog, ShieldCheck, Store, Users } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { createStaffUser, toggleUserActive, resetUserPassword, updateStaffUser, setUserPermissions } from "./actions";
import { CAPABILITY_GROUPS, EDITABLE_ROLES, effectiveCaps } from "@/lib/permissions";
import ListFilter from "@/components/portal/ListFilter";
import ConfirmButton from "@/components/portal/ConfirmButton";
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
  updated: "ცვლილებები შენახულია.",
  perms: "უფლებები შენახულია — ცვლილება მაშინვე მოქმედებს.",
};

const ERR: Record<string, string> = {
  fields: "შეავსეთ ყველა ველი — პაროლი მინიმუმ 8 სიმბოლო.",
  club: "კლუბის მენეჯერებს კლუბი აურჩიეთ.",
  exists: "ამ ელფოსტით ანგარიში უკვე არსებობს.",
  self: "საკუთარი ანგარიშის გათიშვა შეუძლებელია.",
  lastadmin: "ეს ბოლო აქტიური სუპერადმინია — ჯერ სხვას მიანიჭეთ როლი.",
  shortpass: "ახალი პაროლი მინიმუმ 8 სიმბოლო უნდა იყოს.",
  email: "ელფოსტა არასწორია.",
  perm: "უფლებების შეცვლა მხოლოდ მთავარ ადმინს შეუძლია.",
};

export default async function AdminUsers({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; ok?: string; error?: string; q?: string; club?: string }>;
}) {
  const t = await getT();
  const me = await requireCap("USER_MANAGE");
  const { tab = "admin", ok, error, q: qRaw = "", club: clubQ = "" } = await searchParams;
  const q = qRaw.trim().toLowerCase();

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
    "mt-1 h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-[#8B1E0F]";
  const userClub = (u: (typeof users)[number]) => u.clubId ?? u.athlete?.clubMemberships?.[0]?.clubId ?? null;
  const hit = (u: (typeof users)[number]) =>
    (!clubQ || userClub(u) === clubQ) && (!q || `${u.name} ${u.email} ${u.athlete?.gid ?? ""}`.toLowerCase().includes(q));
  const initials = (n: string) => n.split(/[\s@.]/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const groups = (
    tab === "clubs"
      ? Object.entries(clubManagersByClub).map(([k, v]) => ({ key: k, title: k, users: v.filter(hit) }))
      : tab === "athletes"
        ? Object.entries(athletesByClub).map(([k, v]) => ({ key: k, title: k, users: v.filter(hit) }))
        : [{ key: "admin", title: "", users: adminUsers.filter(hit) }]
  ).filter((g) => g.users.length > 0);
  const roleOptions = [
    <option key="GENERAL_SECRETARY" value="GENERAL_SECRETARY">{t("გენერალური მდივანი")}</option>,
    <option key="PRESIDENT" value="PRESIDENT">{t("პრეზიდენტი")}</option>,
    <option key="VICE_PRESIDENT" value="VICE_PRESIDENT">{t("ვიცე-პრეზიდენტი")}</option>,
    <option key="REGIONAL_REP" value="REGIONAL_REP">{t("რეგიონული წარმომადგენელი")}</option>,
    <option key="CLUB_MANAGER" value="CLUB_MANAGER">{t("კლუბის მენეჯერი")}</option>,
    <option key="SEMINAR_ORGANIZER" value="SEMINAR_ORGANIZER">{t("ორგანიზატორი (მხოლოდ თავისი სემინარი / ტურნირი)")}</option>,
  ];
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <PageTitle icon={UserCog} subtitle={t("ფედერაციის ადმინისტრაციის, სტუდიების მენეჯერებისა და სპორტსმენების ანგარიშები.")}>{t("მომხმარებლები")}</PageTitle>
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
      <nav className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
        {([
          ["admin", t("ადმინისტრაცია"), adminUsers.length, ShieldCheck],
          ["clubs", t("სტუდიები"), clubManagerUsers.length, Store],
          ["athletes", t("სპორტსმენები"), athleteUsers.length, Users],
        ] as const).map(([key, lbl, n, Icon]) => (
          <Link
            key={key}
            replace
            scroll={false}
            href={`/portal/users?tab=${key}`}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-[13.5px] font-semibold transition-colors ${
              tab === key ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"
            }`}
          >
            <Icon size={15} />
            {lbl}
            <span className={`tabular-nums ${tab === key ? "text-white/75" : "text-neutral-400"}`}>{n}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-4 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <ListFilter
            placeholder={tab === "athletes" ? t("ძებნა: სახელი, ელფოსტა, GID…") : t("ძებნა: სახელი, ელფოსტა…")}
            clubs={tab === "admin" ? undefined : clubs.map((c) => ({ value: c.id, label: clubDisplay(c) ?? c.name }))}
          />
          {q || clubQ ? (
            <p className="-mt-1 text-[12.5px] text-neutral-500">{t("ნაპოვნია:")} <b className="tabular-nums text-neutral-800">{groups.reduce((n, g) => n + g.users.length, 0)}</b></p>
          ) : null}
          {groups.map((g) => (
            <section key={g.key} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
              {g.title && (
                <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
                  <span className="truncate text-[13.5px] font-bold text-neutral-800">{g.title}</span>
                  <span className="shrink-0 text-[12px] tabular-nums text-neutral-400">{g.users.length}</span>
                </div>
              )}
              <ul className="divide-y divide-neutral-100">
                {g.users.map((u) => (
                  <li key={u.id}>
                    <details className="group">
                      <summary className={`flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-neutral-50 [&::-webkit-details-marker]:hidden ${u.isActive ? "" : "opacity-60"}`}>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F]/10 text-[12.5px] font-bold text-[#8B1E0F]">
                          {initials(u.name || u.email)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{u.name}</span>
                          <span className="block truncate text-[12px] text-neutral-500">
                            {u.email}
                            {u.athlete?.gid ? ` · ${u.athlete.gid}` : ""}
                            {u.region ? ` · ${u.region}` : ""}
                          </span>
                        </span>
                        {tab === "admin" && (
                          <span className="hidden shrink-0 rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-neutral-700 sm:inline">{t(ROLE_LABELS[u.role])}</span>
                        )}
                        {!u.isActive && <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-red-700">{t("გათიშული")}</span>}
                        <ChevronDown size={16} className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="space-y-3 border-t border-neutral-100 bg-neutral-50/60 p-4">
                          <form action={updateStaffUser} className="grid gap-3 sm:grid-cols-2">
                            <input type="hidden" name="id" value={u.id} />
                            <input type="hidden" name="back" value={tab} />
                            <div>
                              <label className={label}>{t("სახელი და გვარი")}</label>
                              <input name="name" defaultValue={u.name ?? ""} className={input} />
                            </div>
                            <div>
                              <label className={label}>{t("ელფოსტა (შესასვლელი)")}</label>
                              <input name="email" type="email" defaultValue={u.email} required className={input} />
                            </div>
                            {u.role !== "ATHLETE" && (<>
                            <div>
                              <label className={label}>{t("როლი")}</label>
                              {u.role === "SUPER_ADMIN" ? (
                                <div className="mt-1 flex h-10 items-center rounded-xl border border-neutral-200 bg-white px-3 text-[14px] text-neutral-500">{t(ROLE_LABELS[u.role])}</div>
                              ) : (
                                <Select name="role" defaultValue={u.role} className="mt-1">
                                  {roleOptions}
                                </Select>
                              )}
                            </div>
                            <div>
                              <label className={label}>{t("კლუბი (მენეჯერისთვის)")}</label>
                              <Select name="clubId" defaultValue={u.clubId ?? ""} className="mt-1">
                                <option value="">—</option>
                                {clubs.map((c) => <option key={c.id} value={c.id}>{clubDisplay(c)}</option>)}
                              </Select>
                            </div>
                            <div>
                              <label className={label}>{t("რეგიონი (წარმომადგენლისთვის)")}</label>
                              <input name="region" defaultValue={u.region ?? ""} className={input} />
                            </div>
                            </>)}
                            <div className="sm:col-span-2">
                              <button className="h-10 rounded-xl bg-[#8B1E0F] px-5 text-[13.5px] font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
                            </div>
                          </form>
                        {EDITABLE_ROLES.includes(u.role) && (
                          <details className="group/p rounded-xl border border-neutral-200 bg-white">
                            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-[13.5px] font-semibold text-neutral-800 [&::-webkit-details-marker]:hidden">
                              <ShieldCheck size={16} className="text-[#8B1E0F]" />
                              {t("უფლებები")}
                              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${u.permissionsCustom ? "bg-[#8B1E0F]/10 text-[#8B1E0F]" : "bg-neutral-100 text-neutral-500"}`}>
                                {u.permissionsCustom ? t("ინდივიდუალური") : t("როლის მიხედვით")} · {CAPABILITY_GROUPS.flatMap((g) => g.caps).filter((c) => effectiveCaps(u).includes(c.cap)).length}
                              </span>
                              <ChevronDown size={15} className="ml-auto text-neutral-400 transition-transform group-open/p:rotate-180" />
                            </summary>
                            {me.role === "SUPER_ADMIN" ? (
                              <form action={setUserPermissions} className="border-t border-neutral-100 p-3">
                                <input type="hidden" name="id" value={u.id} />
                                <div className="grid gap-4 sm:grid-cols-2">
                                  {CAPABILITY_GROUPS.map((g) => (
                                    <fieldset key={g.label}>
                                      <legend className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">{t(g.label)}</legend>
                                      <div className="space-y-1">
                                        {g.caps.map((c) => (
                                          <label key={c.cap} className="flex cursor-pointer items-start gap-2 rounded-lg px-1.5 py-1 text-[13px] text-neutral-700 hover:bg-neutral-50">
                                            <input type="checkbox" name="cap" value={c.cap} defaultChecked={effectiveCaps(u).includes(c.cap)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#8B1E0F]" />
                                            {t(c.label)}
                                          </label>
                                        ))}
                                      </div>
                                    </fieldset>
                                  ))}
                                </div>
                                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3">
                                  <button className="h-9 rounded-lg bg-[#8B1E0F] px-4 text-[13px] font-semibold text-white hover:bg-[#741909]">{t("უფლებების შენახვა")}</button>
                                  {u.permissionsCustom && (
                                    <button name="reset" value="1" className="h-9 rounded-lg border border-neutral-300 bg-white px-3 text-[12.5px] font-semibold text-neutral-600 hover:bg-neutral-50">{t("როლის საწყის უფლებებზე დაბრუნება")}</button>
                                  )}
                                </div>
                              </form>
                            ) : (
                              <p className="border-t border-neutral-100 px-3 py-2.5 text-[12.5px] text-neutral-500">{t("უფლებების შეცვლა მხოლოდ მთავარ ადმინს შეუძლია.")}</p>
                            )}
                          </details>
                        )}
                        <div className="flex flex-col gap-2 border-t border-neutral-200/70 pt-3 sm:flex-row sm:items-center">
                          <form action={resetUserPassword} className="flex min-w-0 flex-1 items-center gap-2">
                            <input type="hidden" name="id" value={u.id} />
                            <input type="hidden" name="back" value={tab} />
                            <KeyRound size={15} className="shrink-0 text-neutral-400" />
                            <input name="password" type="text" minLength={8} required placeholder={t("ახალი პაროლი (მინ. 8)")} className="h-9 min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 text-[13px] outline-none focus:border-[#8B1E0F]" />
                            <button className="h-9 shrink-0 rounded-lg border border-neutral-300 bg-white px-3 text-[12.5px] font-semibold text-neutral-700 hover:bg-neutral-100">{t("გადაყენება")}</button>
                          </form>
                          <form action={toggleUserActive}>
                            <input type="hidden" name="id" value={u.id} />
                            <input type="hidden" name="back" value={tab} />
                            <ConfirmButton
                              message={u.isActive ? t("გავთიშო ეს ანგარიში? მომხმარებელი ვეღარ შევა.") : t("ჩავრთო ეს ანგარიში?")}
                              className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border bg-white px-3 text-[12.5px] font-semibold sm:w-auto ${u.isActive ? "border-red-200 text-red-700 hover:bg-red-50" : "border-green-300 text-green-700 hover:bg-green-50"}`}
                            >
                              <Power size={14} /> {u.isActive ? t("გათიშვა") : t("ჩართვა")}
                            </ConfirmButton>
                          </form>
                        </div>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {groups.length === 0 && (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-white/60 px-6 py-10 text-center text-[14px] text-neutral-500">{q ? t("ვერაფერი მოიძებნა") : t("ანგარიშები ჯერ არ არის.")}</div>
          )}
        </div>

        {/* Right Sidebar: Create New Account */}
        <form action={createStaffUser} className="h-fit rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm lg:sticky lg:top-20">
          <h2 className="flex items-center gap-2 text-[16px] font-bold text-neutral-900"><UserPlus size={18} className="text-[#8B1E0F]" />{t("ახალი თანამშრომელი")}</h2>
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
              <Select id="u-role" name="role" required className="mt-1">
                {roleOptions}
              </Select>
            </div>
            <div>
              <label className={label} htmlFor="u-club">{t("კლუბი (მენეჯერისთვის)")}</label>
              <Select id="u-club" name="clubId" className={input}>
                <option value="">—</option>
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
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
