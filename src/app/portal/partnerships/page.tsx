import Select from "@/components/Select";
import PageTitle from "@/components/portal/PageTitle";
import Link from "next/link";
import BackLink from "@/components/portal/BackLink";
import { Camera, ChevronDown, HeartHandshake, Plus, Trash2, Unlink, UserRound } from "lucide-react";
import ListFilter from "@/components/portal/ListFilter";
import ConfirmButton from "@/components/portal/ConfirmButton";
import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { fmtDate } from "@/lib/labels";
import { formPartnership, splitPartnership, uploadCouplePhoto, deletePartnership } from "./actions";
import { CouplePhoto } from "@/components/Photo";
import PhotoInput from "@/components/PhotoInput";
import SearchableAthleteSelect from "./SearchableAthleteSelect";
import CoupleDialog from "./CoupleDialog";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("წყვილები · პორტალი") };
}

export default async function AdminPartnerships({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; show?: string; q?: string; club?: string; new?: string; leader?: string; follower?: string }>;
}) {
  const t = await getT();
  const user = await requireUser();
  const scope = clubScope(user);
  // View access: same as before — any registry admin (incl. secretary,
  // read-only here) or a club manager (their own club's couples).
  const isRegistryAdmin = user.role !== "CLUB_MANAGER" && can(user, "ATHLETE_MANAGE_ALL");
  if (!isRegistryAdmin && user.role !== "CLUB_MANAGER") {
    redirect("/portal");
  }
  const canManageAny = can(user, "PARTNERSHIP_MANAGE_ALL");
  const canManageOwnClub = can(user, "PARTNERSHIP_MANAGE_OWN_CLUB");
  const canManageCouples = canManageAny || canManageOwnClub;
  const { ok, error, show, q = "", club: clubQ = "", new: newQ, leader: leaderQ, follower: followerQ } = await searchParams;
  const pre = { open: newQ === "1", leader: leaderQ, follower: followerQ };
  const showPast = show === "past";

  const clubFilter = scope ? {
    OR: [
      { leader: { clubMemberships: { some: { clubId: scope.clubId, endDate: null } } } },
      { follower: { clubMemberships: { some: { clubId: scope.clubId, endDate: null } } } }
    ]
  } : {};

  const athleteFilter = scope ? {
    clubMemberships: { some: { clubId: scope.clubId, endDate: null } }
  } : {};

  const canAnyCouple = can(user, "PARTNERSHIP_MANAGE_ALL");
  const allClubs = canAnyCouple
    ? await db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, nameEn: true, nameLang: true } })
    : [];

  const [activeAll, pastAll, freeMales, freeFemales, filterClubs] = await Promise.all([
    db.partnership.findMany({
      where: { endDate: null, ...clubFilter },
      include: { leader: true, follower: true, club: true, secondClub: true },
      orderBy: { startDate: "desc" },
    }),
    db.partnership.findMany({
      where: { endDate: { not: null }, ...clubFilter },
      include: { leader: true, follower: true },
      orderBy: { endDate: "desc" },
      take: 10,
    }),
    db.athlete.findMany({
      where: {
        isActive: true, status: "APPROVED", gender: "MALE",
        ...athleteFilter,
        asLeader: { none: { endDate: null } },
        asFollower: { none: { endDate: null } },
      },
      include: { clubMemberships: { where: { endDate: null }, include: { club: { select: { name: true, nameEn: true, nameLang: true } } }, take: 1 } },
      orderBy: { lastName: "asc" },
    }),
    db.athlete.findMany({
      where: {
        isActive: true, status: "APPROVED", gender: "FEMALE",
        ...athleteFilter,
        asLeader: { none: { endDate: null } },
        asFollower: { none: { endDate: null } },
      },
      include: { clubMemberships: { where: { endDate: null }, include: { club: { select: { name: true, nameEn: true, nameLang: true } } }, take: 1 } },
      orderBy: { lastName: "asc" },
    }),
    scope ? Promise.resolve([]) : db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, nameEn: true, nameLang: true } }),
  ]);
  const opt = (list: typeof freeMales) =>
    list.map((a) => ({ id: a.id, firstName: a.firstName, lastName: a.lastName, gid: a.gid, club: clubDisplay(a.clubMemberships[0]?.club) ?? null }));
  const needle = q.trim().toLowerCase();
  const match = (p: { clubId?: string | null; secondClubId?: string | null; leader: { firstName: string; lastName: string; gid: string }; follower: { firstName: string; lastName: string; gid: string } }) =>
    (!clubQ || p.clubId === clubQ || p.secondClubId === clubQ) &&
    (!needle ||
      [p.leader.firstName, p.leader.lastName, p.leader.gid, p.follower.firstName, p.follower.lastName, p.follower.gid].join(" ").toLowerCase().includes(needle));
  const active = activeAll.filter(match);
  const past = pastAll.filter(match);

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";

  const chip = (on: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${on ? "bg-[#8B1E0F] text-white" : "border border-neutral-300 bg-white text-neutral-600"}`;
  const names = (p: { leader: { firstName: string; lastName: string }; follower: { firstName: string; lastName: string } }) =>
    `${p.leader.firstName} ${p.leader.lastName} - ${p.follower.firstName} ${p.follower.lastName}`;

  return (
    <div>
      <div className="md:hidden"><BackLink /></div>
      <PageTitle
        icon={HeartHandshake}
        count={activeAll.length}
        subtitle={t("დაშლისას ისტორია ინახება.")}
        action={canManageCouples && (
          <CoupleDialog defaultOpen={!!pre.open || error === "pick" || error === "busy" || error === "notapproved"}>
            <p className="mb-4 text-[12.5px] text-neutral-500">{freeMales.length} {t("თავისუფალი ბიჭი ·")} {freeFemales.length} {t("თავისუფალი გოგო")}</p>
      <form action={formPartnership} className="space-y-4">
        <div className="space-y-4">
          <div>
            <label className="text-xs uppercase tracking-wider text-neutral-500" htmlFor="leaderId">
              {t("პარტნიორი")}
            </label>
            <div className="mt-1">
              <SearchableAthleteSelect name="leaderId" options={opt(freeMales)} defaultId={pre.leader} placeholder={t("აირჩიეთ კაცი პარტნიორი...")} />
            </div>
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-neutral-500" htmlFor="followerId">
              {t("პარტნიორი ქალი")}
            </label>
            <div className="mt-1">
              <SearchableAthleteSelect name="followerId" options={opt(freeFemales)} defaultId={pre.follower} placeholder={t("აირჩიეთ ქალი პარტნიორი...")} />
            </div>
          </div>
          {canAnyCouple && (
            <>
              <div>
                <label className="text-xs uppercase tracking-wider text-neutral-500" htmlFor="clubId">
                  {t("წარმოადგენს კლუბს")}
                </label>
                <Select id="clubId" name="clubId" className={input}>
                  <option value="">{t("პარტნიორის კლუბი (ავტომატურად)")}</option>
                  {allClubs.map((c) => <option key={c.id} value={c.id}>{clubDisplay(c) ?? c.name}</option>)}
                </Select>
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider text-neutral-500" htmlFor="secondClubId">
                  {t("მეორე კლუბი (თუ პარტნიორები სხვადასხვა კლუბიდან არიან)")}
                </label>
                <Select id="secondClubId" name="secondClubId" className={input}>
                  <option value="">{t("ავტომატურად (თუ სხვა სტუდიიდანაა)")}</option>
                  {allClubs.map((c) => <option key={c.id} value={c.id}>{clubDisplay(c) ?? c.name}</option>)}
                </Select>
              </div>
            </>
          )}
          <p className="rounded-xl bg-neutral-50 px-3 py-2 text-[12px] leading-snug text-neutral-500">{t("თუ პარტნიორები სხვადასხვა სტუდიიდან არიან, წყვილს ორივე სტუდიის სახელი მიეწერება.")}</p>
          <button className="h-11 w-full rounded-xl bg-[#8B1E0F] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#741909]">
            {t("წყვილის შექმნა")}
          </button>
        </div>
      </form>
          </CoupleDialog>
        )}
      >
        {t("წყვილები")}
      </PageTitle>

      {ok && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {ok === "formed" ? t("წყვილი შეიქმნა.") : ok === "photo" ? t("ფოტო აიტვირთა.") : ok === "deleted" ? t("წყვილი წაიშალა.") : t("წყვილი დაიშალა — ისტორია შენარჩუნებულია.")}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error === "hasentries"
            ? t("ეს წყვილი შეჯიბრებაში მონაწილეობდა — წაშლა შეუძლებელია, რომ შედეგები არ დაიკარგოს. გამოიყენეთ „წყვილის დაშლა“.")
            : error === "busy"
            ? t("ერთ-ერთ ათლეტს უკვე ჰყავს მოქმედი პარტნიორი — ჯერ არსებული წყვილი დაშალეთ.")
            : error === "photo"
              ? t("ფოტო ვერ აიტვირთა — აირჩიეთ სურათის ფაილი.")
              : error === "notapproved"
                ? t("წყვილის შექმნა შეიძლება მხოლოდ ფედერაციის მიერ დამტკიცებული ათლეტებით.")
                : t("აირჩიეთ ორი განსხვავებული ათლეტი.")}
        </p>
      )}


      <nav className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
        <Link replace scroll={false} href={`/portal/partnerships${q || clubQ ? `?${new URLSearchParams({ ...(q ? { q } : {}), ...(clubQ ? { club: clubQ } : {}) })}` : ""}`} className={chip(!showPast)}>{t("მოქმედი")} <span className="tabular-nums opacity-70">{active.length}</span></Link>
        <Link replace scroll={false} href={`/portal/partnerships?show=past${q ? `&q=${encodeURIComponent(q)}` : ""}${clubQ ? `&club=${clubQ}` : ""}`} className={chip(showPast)}>{t("დაშლილი")} <span className="tabular-nums opacity-70">{past.length}</span></Link>
      </nav>
      <div className="mt-3">
        <ListFilter placeholder={t("ძებნა: სახელი, GID…")} clubs={filterClubs.map((c) => ({ value: c.id, label: clubDisplay(c) ?? c.name }))} />
      </div>

      {!showPast && (
        <ul className="mt-4 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {active.map((p) => (
            <li key={p.id} className="flex items-start">
              <details className="group min-w-0 flex-1">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2.5 sm:px-4 [&::-webkit-details-marker]:hidden">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-neutral-100">
                    <CouplePhoto couple={p} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold leading-snug text-neutral-900">{names(p)}</span>
                    <span className="block truncate text-[12.5px] text-neutral-500">
                      {[clubDisplay(p.club), clubDisplay(p.secondClub)].filter(Boolean).join(" · ") || "—"} · {fmtDate(p.startDate, t.lang)}{t("-დან")}
                    </span>
                  </span>
                  <ChevronDown size={18} className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
                </summary>
                <div className="border-t border-neutral-100 bg-neutral-50/60 px-3 py-3 sm:px-4">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[p.leader, p.follower].map((a) => (
                      <Link key={a.id} href={`/portal/athletes/${a.id}`} className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[13px] font-semibold text-neutral-800 hover:border-[#8B1E0F]/40">
                        <UserRound size={15} className="text-[#8B1E0F]" />
                        <span className="min-w-0 flex-1 truncate">{a.firstName} {a.lastName}</span>
                        <span className="font-mono text-[11px] text-neutral-400">{a.gid}</span>
                      </Link>
                    ))}
                  </div>
                  {canManageCouples && (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <form action={uploadCouplePhoto} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-neutral-200 bg-white p-1.5 pl-3">
                        <input type="hidden" name="id" value={p.id} />
                        <Camera size={15} className="shrink-0 text-neutral-400" />
                        <PhotoInput className="block w-full min-w-0 text-[12.5px] text-neutral-500 file:mr-2 file:h-8 file:cursor-pointer file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:text-[12.5px] file:font-semibold file:text-neutral-800" />
                        <button className="h-8 shrink-0 rounded-lg bg-[#8B1E0F] px-3 text-[12.5px] font-semibold text-white hover:bg-[#741909]">{t("ფოტოს შენახვა")}</button>
                      </form>
                      <form action={splitPartnership}>
                        <input type="hidden" name="id" value={p.id} />
                        <ConfirmButton
                          message={t("დავშალო ეს წყვილი? ისტორია შეინახება.")}
                          className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 text-[13px] font-semibold text-red-700 hover:bg-red-50 sm:w-auto"
                        >
                          <Unlink size={15} /> {t("წყვილის დაშლა")}
                        </ConfirmButton>
                      </form>
                    </div>
                  )}
                </div>
              </details>
              {canManageCouples && (
                <form action={deletePartnership} className="shrink-0 py-3.5 pr-2">
                  <input type="hidden" name="id" value={p.id} />
                  <ConfirmButton
                    message={t("წავშალო ეს წყვილი? თუ შეჯიბრებაში უკვე მონაწილეობდა, წაშლა ვერ მოხერხდება — მაშინ დაშალეთ.")}
                    title={t("წაშლა")}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </ConfirmButton>
                </form>
              )}
            </li>
          ))}
          {active.length === 0 && <li className="py-12 text-center text-neutral-500">{needle || clubQ ? t("ვერაფერი მოიძებნა") : t("წყვილი ჯერ არ არის.")}</li>}
        </ul>
      )}

      {showPast && (
        <ul className="mt-4 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {past.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold leading-snug text-neutral-600">{names(p)}</span>
                <span className="block text-[12.5px] tabular-nums text-neutral-400">{fmtDate(p.startDate, t.lang)} – {p.endDate ? fmtDate(p.endDate, t.lang) : ""}</span>
              </span>
              <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-bold text-neutral-500">{t("დაშლილი")}</span>
              {canManageCouples && (
                <form action={deletePartnership}>
                  <input type="hidden" name="id" value={p.id} />
                  <ConfirmButton
                    message={t("წავშალო ეს წყვილი? თუ შეჯიბრებაში უკვე მონაწილეობდა, წაშლა ვერ მოხერხდება — მაშინ დაშალეთ.")}
                    title={t("წაშლა")}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </ConfirmButton>
                </form>
              )}
            </li>
          ))}
          {past.length === 0 && <li className="py-12 text-center text-neutral-500">{t("დაშლილი წყვილი არ არის.")}</li>}
        </ul>
      )}
    </div>
  );
}
