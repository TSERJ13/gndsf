import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { updateClub, toggleClubActive, inviteManagerAction } from "../actions";
import { managerStatus } from "@/lib/clubAccounts";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("კლუბის რედაქტირება") };
}

export default async function EditClub({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; invite?: string }>;
}) {
  const t = await getT();
  await requireRole(REGISTRY_ADMINS);
  const { id } = await params;
  const { ok, error, invite } = await searchParams;
  const c = await db.club.findUnique({
    where: { id },
    include: {
      _count: { select: { memberships: { where: { endDate: null } } } },
      managers: true,
    },
  });
  if (!c) notFound();
  const active = await managerStatus(c.managers.map((m) => m.id));

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div className="max-w-xl">
      <Link href="/portal/clubs" className="text-sm text-neutral-500 hover:text-neutral-900">
        {t("← კლუბები")}
      </Link>
      <h1 className="mt-2 text-[24px] font-bold leading-tight text-neutral-900">{c.name}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {c._count.memberships} {t("აქტიური სპორტსმენი ·")}{" "}
        {c.managers.map((m) => m.name).join(", ") || t("მენეჯერი არ ჰყავს")}
      </p>

      {ok && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {ok === "updated" ? t("შენახულია.") : ok === "created" ? t("სტუდია დაემატა.") : t("სტატუსი შეიცვალა.")}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error === "hasathletes"
            ? t("კლუბს აქტიური სპორტსმენები ჰყავს — ჯერ ტრანსფერით გადაიყვანეთ.")
            : t("სახელი და ქალაქი სავალდებულოა.")}
        </p>
      )}

      <form action={updateClub} className="mt-6 space-y-3 rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
        <input type="hidden" name="id" value={c.id} />
        <div>
          <label className={label} htmlFor="name">{t("დასახელება")}</label>
          <input id="name" name="name" defaultValue={c.name} required className={input} />
        </div>
        <div>
          <label className={label} htmlFor="nameEn">{t("დასახელება (EN)")}</label>
          <input id="nameEn" name="nameEn" defaultValue={c.nameEn ?? ""} className={input} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="city">{t("ქალაქი")}</label>
            <input id="city" name="city" defaultValue={c.city} required className={input} />
          </div>
          <div>
            <label className={label} htmlFor="phone">{t("ტელეფონი")}</label>
            <input id="phone" name="phone" defaultValue={c.phone ?? ""} className={input} />
          </div>
        </div>
        <div>
          <label className={label} htmlFor="address">{t("მისამართი")}</label>
          <input id="address" name="address" defaultValue={c.address ?? ""} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="email">{t("ელფოსტა")}</label>
          <input id="email" name="email" type="email" defaultValue={c.email ?? ""} className={input} />
        </div>
        <button className="rounded-xl bg-[#8B1E0F] px-5 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
          {t("შენახვა")}
        </button>
      </form>

      <section className="mt-6 rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
        <h2 className="text-[16px] font-bold text-neutral-900">{t("სტუდიის ანგარიში (კლუბის პანელი)")}</h2>
        <p className="mt-1 text-sm text-neutral-500">
          {t("მენეჯერს ელფოსტაზე მიუვა ბმული, რომლითაც თავად დააყენებს პაროლს (7 დღე). მერე პაროლს „პარამეტრებში“ შეცვლის, ან „დაგავიწყდათ პაროლი?“-თ აღადგენს.")}
        </p>
        {invite && (
          <p
            className={`mt-3 rounded border px-3 py-2 text-sm ${
              invite === "sent" ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"
            }`}
          >
            {{
              sent: t("მოსაწვევი წერილი გაიგზავნა."),
              "mail-off": t("ანგარიში შეიქმნა, მაგრამ ფოსტა არ არის ჩართული — წერილი ვერ გაიგზავნა."),
              "email-taken": t("ეს ელფოსტა უკვე სხვა ანგარიშს ეკუთვნის."),
              "bad-email": t("ელფოსტა არასწორია."),
            }[invite] ?? invite}
          </p>
        )}
        {c.managers.length > 0 && (
          <ul className="mt-3 divide-y divide-neutral-100 text-sm">
            {c.managers.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  <span className="font-medium">{m.name}</span> · {m.email}
                  <span
                    className={`ml-2 rounded px-1.5 py-0.5 text-xs ${
                      active.has(m.id) ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {active.has(m.id) ? t("აქტიური") : t("ელოდება პაროლს")}
                  </span>
                </span>
                <form action={inviteManagerAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="email" value={m.email} />
                  <button className="rounded-lg border border-neutral-300 px-3 py-1 text-xs hover:bg-neutral-50">
                    {t("ბმულის თავიდან გაგზავნა")}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={inviteManagerAction} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <input type="hidden" name="id" value={c.id} />
          <div>
            <label className={label} htmlFor="m-name">{t("მენეჯერის სახელი")}</label>
            <input id="m-name" name="name" className={input} />
          </div>
          <div>
            <label className={label} htmlFor="m-email">{t("ელფოსტა")}</label>
            <input id="m-email" name="email" type="email" required defaultValue={c.managers.length ? "" : c.email ?? ""} className={input} />
          </div>
          <button className="rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
            {c.managers.length ? t("კიდევ ერთი მენეჯერი") : t("ანგარიშის შექმნა")}
          </button>
        </form>
      </section>

      <form action={toggleClubActive} className="mt-4">
        <input type="hidden" name="id" value={c.id} />
        <button
          className={`rounded border px-4 py-2 text-sm ${
            c.isActive
              ? "border-red-200 text-red-700 hover:bg-red-50"
              : "border-green-300 text-green-700 hover:bg-green-50"
          }`}
        >
          {c.isActive ? t("კლუბის გათიშვა") : t("კლუბის ჩართვა")}
        </button>
      </form>
    </div>
  );
}
