import PageTitle from "@/components/portal/PageTitle";
import { Building2 } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { createClub, transferAthlete, bulkCreateClubs } from "./actions";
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
};
const ERR: Record<string, string> = {
  fields: "სახელი და ქალაქი სავალდებულოა.",
  email: "მენეჯერის ელფოსტა არასწორია.",
  transfer: "აირჩიეთ სპორტსმენი და კლუბი.",
  sameclub: "სპორტსმენი უკვე ამ კლუბშია.",
};

export default async function AdminClubs({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; created?: string; sent?: string; bad?: string }>;
}) {
  const t = await getT();
  await requireRole(REGISTRY_ADMINS);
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

  return (
    <div>
      <PageTitle icon={Building2}>{t("კლუბები")}</PageTitle>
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

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="h-fit overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200 text-left text-xs uppercase tracking-wider text-neutral-500">
              <tr>
                <th className="px-4 py-3">{t("კლუბი")}</th>
                <th className="px-4 py-3">{t("ქალაქი")}</th>
                <th className="px-4 py-3 text-right">{t("სპორტსმენი")}</th>
                <th className="px-4 py-3 text-right">{t("მენეჯერი")}</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {clubs.map((c) => (
                <tr key={c.id} className={c.isActive ? "" : "opacity-50"}>
                  <td className="px-4 py-3 font-medium">
                    {c.name}
                    {!c.isActive && (
                      <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-xs">{t("გათიშული")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-neutral-600">{t(c.city)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c._count.memberships}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c._count.managers}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/portal/clubs/${c.id}`}
                      className="rounded-lg border border-neutral-300 px-3 py-1 text-xs hover:bg-neutral-50"
                    >
                      {t("რედაქტირება")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-6">
          <form action={createClub} className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
            <h2 className="text-[16px] font-bold text-neutral-900">{t("ახალი კლუბი")}</h2>
            <div className="mt-4 space-y-3">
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

          <form action={bulkCreateClubs} className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
            <h2 className="text-[16px] font-bold text-neutral-900">{t("რამდენიმე სტუდია ერთად")}</h2>
            <p className="mt-1 text-xs text-neutral-500">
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

          <form action={transferAthlete} className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
            <h2 className="text-[16px] font-bold text-neutral-900">{t("სპორტსმენის ტრანსფერი")}</h2>
            <p className="mt-1 text-xs text-neutral-500">
              {t("ძველი კლუბის ისტორია და შედეგები უცვლელი რჩება.")}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className={label} htmlFor="t-athlete">{t("სპორტსმენი")}</label>
                <select id="t-athlete" name="athleteId" required className={input}>
                  {athletes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.firstName} {a.lastName} ({clubDisplay(a.clubMemberships[0]?.club) ?? t("უკლუბო")})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label} htmlFor="t-club">{t("ახალი კლუბი")}</label>
                <select id="t-club" name="clubId" required className={input}>
                  {clubs.filter((c) => c.isActive).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
                {t("ტრანსფერი")}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
