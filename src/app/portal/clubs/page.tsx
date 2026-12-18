import Select from "@/components/Select";
import PageTitle from "@/components/portal/PageTitle";
import { ArrowLeftRight, Building2, ChevronDown, ChevronRight, ListPlus, MapPin, Plus, Trash2, UserCog, Users } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { createClub, transferAthlete, bulkCreateClubs, deleteClub } from "./actions";
import ConfirmButton from "@/components/portal/ConfirmButton";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("კლუბები · ადმინი") };
}

const MSG: Record<string, string> = {
  created: "კლუბი დაემატა.",
  transferred: "ტრანსფერი შესრულდა — ისტორია შენარჩუნებულია.",
  updated: "კლუბი განახლდა.",
  deleted: "კლუბი წაიშალა.",
  archived: "სტუდიას ისტორია ჰქონდა, ამიტომ გაითიშა და არქივში გადავიდა. მისი სპორტსმენები: არქივი → „სტუდიის გარეშე“.",
};
const ERR: Record<string, string> = {
  fields: "სახელი და ქალაქი სავალდებულოა.",
  email: "მენეჯერის ელფოსტა არასწორია.",
  transfer: "აირჩიეთ სპორტსმენი და კლუბი.",
  sameclub: "სპორტსმენი უკვე ამ კლუბშია.",
  history: "ამ კლუბს აქვს ისტორია (სპორტსმენები, შედეგები, წყვილები ან რეგისტრაციები) — წაშლა შეუძლებელია. გახსენით კლუბი და გამოიყენეთ „კლუბის გათიშვა“.",
};

export default async function AdminClubs({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; created?: string; sent?: string; bad?: string }>;
}) {
  const t = await getT();
  await requireCap("CLUB_MANAGE");
  const { ok, error, created, sent, bad } = await searchParams;

  const [clubs, athletes] = await Promise.all([
    db.club.findMany({
      include: {
        _count: { select: { memberships: { where: { endDate: null } }, managers: true } },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    db.athlete.findMany({
      where: { isActive: true },
      include: { clubMemberships: { where: { endDate: null }, include: { club: true } } },
      orderBy: { lastName: "asc" },
    }),
  ]);

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";
  const fold = "group h-fit rounded-2xl border border-neutral-200 bg-white shadow-sm";
  const sum = "flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-[15px] font-bold text-neutral-900 [&::-webkit-details-marker]:hidden";

  return (
    <div>
      <PageTitle icon={Building2} count={clubs.length} subtitle={t("სტუდიები, მათი მენეჯერები და სპორტსმენები.")}>{t("კლუბები")}</PageTitle>
      {ok && MSG[ok] && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{t(MSG[ok])}</p>
      )}
      {ok === "bulk" && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {t("ახალი სტუდია:")} {created ?? 0} {t("· მოსაწვევი გაიგზავნა:")} {sent ?? 0}
          {bad && <span className="block text-red-700">{t("ვერ დამუშავდა სტრიქონ(ებ)ი:")} {bad} {t("— შეამოწმეთ ფორმატი ან ელფოსტა.")}</span>}
        </p>
      )}
      {error && ERR[error] && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{t(ERR[error])}</p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-fit overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
            <span className="text-[13px] font-semibold text-neutral-700">
              {t("აქტიური")} <span className="tabular-nums text-neutral-400">{clubs.filter((c) => c.isActive).length}</span>
            </span>
            <span className="text-[12.5px] text-neutral-500">
              {t("სპორტსმენი")} <span className="font-semibold tabular-nums text-neutral-700">{clubs.reduce((n, c) => n + c._count.memberships, 0)}</span>
            </span>
          </div>
          {clubs.length === 0 && <p className="px-4 py-10 text-center text-[13.5px] text-neutral-500">{t("კლუბები ჯერ არ არის.")}</p>}
          <ul className="divide-y divide-neutral-100">
            {clubs.map((c) => (
              <li key={c.id} className="flex items-center pr-2 transition-colors hover:bg-neutral-50">
                <Link
                  href={`/portal/clubs/${c.id}`}
                  className={`flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-2 ${c.isActive ? "" : "opacity-55"}`}
                >
                  {c.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-xl border border-neutral-200 object-cover" />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[13px] font-bold text-[#8B1E0F]">
                      {c.name.trim().slice(0, 2)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[14.5px] font-semibold text-neutral-900">{clubDisplay(c)}</span>
                      {!c.isActive && <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600">{t("გათიშული")}</span>}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 truncate text-[12.5px] text-neutral-500">
                      <MapPin size={12} className="shrink-0" />
                      {t(c.city)}
                      {c.nameLang === "en" && c.nameEn && <span className="truncate"> · {c.name}</span>}
                    </div>
                  </div>
                  <div className="hidden shrink-0 items-center gap-4 text-[12.5px] text-neutral-500 sm:flex">
                    <span className="flex items-center gap-1" title={t("სპორტსმენი")}>
                      <Users size={14} /> <span className="font-semibold tabular-nums text-neutral-800">{c._count.memberships}</span>
                    </span>
                    <span className={`flex items-center gap-1 ${c._count.managers === 0 ? "text-amber-600" : ""}`} title={t("მენეჯერი")}>
                      <UserCog size={14} /> <span className="font-semibold tabular-nums">{c._count.managers}</span>
                    </span>
                  </div>
                  <ChevronRight size={16} className="shrink-0 text-neutral-300" />
                </Link>
                <form action={deleteClub}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="from" value="list" />
                  <ConfirmButton
                    message={t("სტუდია წაიშლება. თუ მას აქვს სპორტსმენები ან ისტორია, ის გაითიშება და არქივში გადავა: სპორტსმენები „სტუდიის გარეშე“ განყოფილებაში აღმოჩნდებიან, მენეჯერები წვდომას დაკარგავენ. ყველაფერი აღდგება.")}
                    title={t("წაშლა")}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <details open className={fold}>
          <summary className={sum}><Plus size={17} className="text-[#8B1E0F]" />{t("ახალი კლუბი")}<ChevronDown size={16} className="ml-auto text-neutral-400 transition-transform group-open:rotate-180" /></summary>
          <form action={createClub} className="px-5 pb-5">
            <div className="space-y-3">
              <div>
                <label className={label} htmlFor="c-name">{t("დასახელება")}</label>
                <input id="c-name" name="name" required className={input} />
              </div>
              <div>
                <label className={label} htmlFor="c-city">{t("ქალაქი")}</label>
                <input id="c-city" name="city" required className={input} />
              </div>
              <div>
                <label className={label} htmlFor="c-mname">{t("მენეჯერის სახელი")}</label>
                <input id="c-mname" name="managerName" className={input} />
              </div>
              <div>
                <label className={label} htmlFor="c-memail">{t("მენეჯერის ელფოსტა")}</label>
                <input id="c-memail" name="managerEmail" type="email" className={input} />
                <p className="mt-1 text-xs text-neutral-500">{t("შეიქმნება კლუბის პანელი და გაიგზავნება პაროლის დასაყენებელი ბმული.")}</p>
              </div>
              <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
                {t("დამატება")}
              </button>
            </div>
          </form>
          </details>

          <details className={fold}>
          <summary className={sum}><ListPlus size={17} className="text-[#8B1E0F]" />{t("რამდენიმე სტუდია ერთად")}<ChevronDown size={16} className="ml-auto text-neutral-400 transition-transform group-open:rotate-180" /></summary>
          <form action={bulkCreateClubs} className="px-5 pb-5">
            <p className="text-xs text-neutral-500">
              {t("ერთი სტრიქონი = ერთი სტუდია:")} <b>{t("სახელი; ქალაქი; ელფოსტა; მენეჯერი")}</b>{t(". შეიძლება Excel-იდან ჩასმა. თითოეულს მიუვა წერილი პაროლის დასაყენებლად.")}
            </p>
            <textarea
              name="list"
              required
              rows={6}
              placeholder={`${t("სტუდია ელეგანსი; თბილისი; info@elegance.ge; ნინო ბერიძე")}\n${t("დანს არტი; ბათუმი; danceart@gmail.com")}`}
              className={`${input} font-mono text-xs`}
            />
            <button className="mt-3 w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
              {t("რეგისტრაცია და მოსაწვევები")}
            </button>
          </form>
          </details>

          <details className={fold}>
          <summary className={sum}><ArrowLeftRight size={17} className="text-[#8B1E0F]" />{t("სპორტსმენის ტრანსფერი")}<ChevronDown size={16} className="ml-auto text-neutral-400 transition-transform group-open:rotate-180" /></summary>
          <form action={transferAthlete} className="px-5 pb-5">
            <p className="text-xs text-neutral-500">
              {t("ძველი კლუბის ისტორია და შედეგები უცვლელი რჩება.")}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className={label} htmlFor="t-athlete">{t("სპორტსმენი")}</label>
                <Select id="t-athlete" name="athleteId" required className={input}>
                  {athletes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.firstName} {a.lastName} ({clubDisplay(a.clubMemberships[0]?.club) ?? t("უკლუბო")})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className={label} htmlFor="t-club">{t("ახალი კლუბი")}</label>
                <Select id="t-club" name="clubId" required className={input}>
                  {clubs.filter((c) => c.isActive).map((c) => (
                    <option key={c.id} value={c.id}>{clubDisplay(c)}</option>
                  ))}
                </Select>
              </div>
              <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
                {t("ტრანსფერი")}
              </button>
            </div>
          </form>
          </details>
        </div>
      </div>
    </div>
  );
}
