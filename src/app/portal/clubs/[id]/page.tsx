import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { updateClub, toggleClubActive, inviteManagerAction, deleteClub } from "../actions";
import ConfirmButton from "@/components/portal/ConfirmButton";
import { managerStatus } from "@/lib/clubAccounts";
import { getT } from "@/lib/i18n/server";
import BackLink from "@/components/portal/BackLink";
import { ChevronDown, ExternalLink, Send } from "lucide-react";
import LogoField from "@/app/portal/settings/LogoField";
import { clubName as clubDisplay } from "@/lib/clubName";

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
  await requireCap("CLUB_MANAGE");
  const { id } = await params;
  const { ok, error, invite } = await searchParams;
  const c = await db.club.findUnique({
    where: { id },
    include: {
      _count: { select: { memberships: { where: { endDate: null } } } },
      managers: true,
      memberships: {
        where: { endDate: null },
        select: { athlete: { select: { id: true, firstName: true, lastName: true, photoUrl: true, gid: true } } },
        orderBy: { athlete: { lastName: "asc" } },
      },
    },
  });
  if (!c) notFound();
  const active = await managerStatus(c.managers.map((m) => m.id));

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div>
      <BackLink href="/portal/clubs" label="კლუბები" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {c.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-2xl border border-neutral-200 object-cover" />
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[15px] font-bold text-[#8B1E0F]">{c.name.trim().slice(0, 2)}</span>
          )}
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-[24px] font-bold leading-tight text-neutral-900">
              <span className="truncate">{clubDisplay(c)}</span>
              {!c.isActive && <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[12px] font-semibold text-neutral-600">{t("გათიშული")}</span>}
            </h1>
            <p className="mt-0.5 text-[13px] text-neutral-500">
              {t(c.city)} · {c._count.memberships} {t("აქტიური სპორტსმენი")}
            </p>
          </div>
        </div>
        <Link href={`/clubs/${c.id}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[13px] font-semibold text-neutral-700 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
          <ExternalLink size={14} /> {t("საჯარო გვერდი")}
        </Link>
      </div>

      {ok && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {ok === "updated" ? t("შენახულია.") : ok === "created" ? t("სტუდია დაემატა.") : t("სტატუსი შეიცვალა.")}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error === "hasathletes"
            ? t("კლუბს აქტიური სპორტსმენები ჰყავს — ჯერ ტრანსფერით გადაიყვანეთ.")
            : error === "history"
            ? t("კლუბს აქვს ისტორია (სპორტსმენები, შედეგები, წყვილები ან რეგისტრაციები) — წაშლა შეუძლებელია. გამოიყენეთ „კლუბის გათიშვა“.")
            : error === "logo"
            ? t("ლოგო ვერ აიტვირთა — აირჩიეთ სურათის ფაილი.")
            : t("სახელი და ქალაქი სავალდებულოა.")}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <form action={updateClub} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <input type="hidden" name="id" value={c.id} />
        <div className="space-y-4 p-5">
          <h2 className="text-[15px] font-bold text-neutral-900">{t("სტუდიის მონაცემები")}</h2>
          <LogoField current={c.logoUrl} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="name">{t("დასახელება")}</label>
              <input id="name" name="name" defaultValue={c.name} required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="nameEn">{t("დასახელება (EN)")}</label>
              <input id="nameEn" name="nameEn" defaultValue={c.nameEn ?? ""} className={input} />
            </div>
          </div>
          <fieldset>
            <legend className={label}>{t("საიტზე ჩანს სახელი")}</legend>
            <div className="mt-1 inline-flex rounded-xl bg-neutral-100 p-1">
              {([["ka", t("ქართულად")], ["en", t("ინგლისურად")]] as const).map(([v, l]) => (
                <label key={v} className="cursor-pointer">
                  <input type="radio" name="nameLang" value={v} defaultChecked={(c.nameLang ?? "ka") === v} className="peer sr-only" />
                  <span className="block rounded-lg px-4 py-1.5 text-[13px] font-semibold text-neutral-500 peer-checked:bg-white peer-checked:text-[#8B1E0F] peer-checked:shadow-sm">{l}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="space-y-3 border-t border-neutral-100 p-5">
          <h3 className="text-[13px] font-bold uppercase tracking-wider text-neutral-400">{t("კონტაქტი")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="city">{t("ქალაქი")}</label>
              <input id="city" name="city" defaultValue={c.city} required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="address">{t("მისამართი")}</label>
              <input id="address" name="address" defaultValue={c.address ?? ""} className={input} />
            </div>
            <div>
              <label className={label} htmlFor="phone">{t("ტელეფონი")}</label>
              <input id="phone" name="phone" defaultValue={c.phone ?? ""} className={input} />
            </div>
            <div>
              <label className={label} htmlFor="email">{t("ელფოსტა")}</label>
              <input id="email" name="email" type="email" defaultValue={c.email ?? ""} className={input} />
            </div>
          </div>
          <fieldset>
            <legend className={label}>{t("ტელეფონი და ელფოსტა საჯარო გვერდზე")}</legend>
            <div className="mt-1 inline-flex flex-wrap rounded-xl bg-neutral-100 p-1">
              {([["public", t("ყველასთვის")], ["members", t("შესულებისთვის")], ["hidden", t("დამალული")]] as const).map(([v, l]) => (
                <label key={v} className="cursor-pointer">
                  <input type="radio" name="contactVisibility" value={v} defaultChecked={(c.contactVisibility ?? "members") === v} className="peer sr-only" />
                  <span className="block rounded-lg px-3.5 py-1.5 text-[13px] font-semibold text-neutral-500 peer-checked:bg-white peer-checked:text-[#8B1E0F] peer-checked:shadow-sm">{l}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="flex justify-end border-t border-neutral-100 bg-neutral-50/60 px-5 py-3">
          <button className="rounded-xl bg-[#8B1E0F] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
        </div>
      </form>

      <div className="space-y-5">
      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <h2 className="text-[15px] font-bold text-neutral-900">{t("სტუდიის ანგარიში (კლუბის პანელი)")}</h2>
        <p className="mt-1 text-[12.5px] leading-snug text-neutral-500">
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
              <li key={m.id} className="flex items-start gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[12px] font-bold text-neutral-600">
                  {(m.name || m.email).trim().slice(0, 2)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold leading-snug text-neutral-900">{m.name || m.email}</span>
                  <span className="block break-all text-[12px] text-neutral-500">{m.email}</span>
                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${active.has(m.id) ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>
                    {active.has(m.id) ? t("აქტიური") : t("ელოდება პაროლს")}
                  </span>
                </span>
                <form action={inviteManagerAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="email" value={m.email} />
                  <button title={t("ბმულის თავიდან გაგზავნა")} aria-label={t("ბმულის თავიდან გაგზავნა")} className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-500 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
                    <Send size={14} />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={inviteManagerAction} className="mt-4 space-y-2.5 border-t border-neutral-100 pt-4">
          <input type="hidden" name="id" value={c.id} />
          <div>
            <label className={label} htmlFor="m-name">{t("მენეჯერის სახელი")}</label>
            <input id="m-name" name="name" className={input} />
          </div>
          <div>
            <label className={label} htmlFor="m-email">{t("ელფოსტა")}</label>
            <input id="m-email" name="email" type="email" required defaultValue={c.managers.length ? "" : c.email ?? ""} className={input} />
          </div>
          <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
            {c.managers.length ? t("კიდევ ერთი მენეჯერი") : t("ანგარიშის შექმნა")}
          </button>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <h2 className="border-b border-neutral-100 px-5 py-3.5 text-[15px] font-bold text-neutral-900">
          {t("სპორტსმენები")} <span className="tabular-nums text-neutral-400">{c.memberships.length}</span>
        </h2>
        {c.memberships.length === 0 ? (
          <p className="px-5 py-6 text-center text-[13px] text-neutral-500">{t("აქტიური სპორტსმენი არ ჰყავს.")}</p>
        ) : (
          <>
          <ul className="divide-y divide-neutral-100">
            {c.memberships.slice(0, 6).map(({ athlete: a }) => (

              <li key={a.id}>
                <Link href={`/portal/athletes/${a.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-neutral-50">
                  {a.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.photoUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[11px] font-bold text-neutral-500">{a.firstName[0]}{a.lastName[0]}</span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-neutral-900">{a.firstName} {a.lastName}</span>
                  {a.gid && <span className="shrink-0 font-mono text-[11px] text-neutral-400">{a.gid}</span>}
                </Link>
              </li>
            ))}
          </ul>
          {c.memberships.length > 6 && (
            <details className="group border-t border-neutral-100">
              <summary className="flex cursor-pointer list-none items-center justify-center gap-1.5 px-5 py-3 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/[0.04] [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">{t("ყველას ნახვა")} ({c.memberships.length})</span>
                <span className="hidden group-open:inline">{t("დაკეცვა")}</span>
                <ChevronDown size={15} className="transition-transform group-open:rotate-180" />
              </summary>
              <ul className="divide-y divide-neutral-100 border-t border-neutral-100">
                {c.memberships.slice(6).map(({ athlete: a }) => (

              <li key={a.id}>
                <Link href={`/portal/athletes/${a.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-neutral-50">
                  {a.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.photoUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[11px] font-bold text-neutral-500">{a.firstName[0]}{a.lastName[0]}</span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-neutral-900">{a.firstName} {a.lastName}</span>
                  {a.gid && <span className="shrink-0 font-mono text-[11px] text-neutral-400">{a.gid}</span>}
                </Link>
              </li>
                ))}
              </ul>
            </details>
          )}
          </>
        )}
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-[13px] font-bold uppercase tracking-wider text-neutral-400">{t("სახიფათო ზონა")}</h2>
        <div className="space-y-2">
      <form action={toggleClubActive}>
        <input type="hidden" name="id" value={c.id} />
        <button
          className={`w-full rounded-xl border bg-white px-4 py-2 text-sm font-semibold ${
            c.isActive
              ? "border-red-200 text-red-700 hover:bg-red-50"
              : "border-green-300 text-green-700 hover:bg-green-50"
          }`}
        >
          {c.isActive ? t("კლუბის გათიშვა") : t("კლუბის ჩართვა")}
        </button>
      </form>
          <form action={deleteClub}>
            <input type="hidden" name="id" value={c.id} />
            <ConfirmButton message={t("სტუდია წაიშლება. თუ მას აქვს სპორტსმენები ან ისტორია, ის გაითიშება და არქივში გადავა: სპორტსმენები „სტუდიის გარეშე“ განყოფილებაში აღმოჩნდებიან, მენეჯერები წვდომას დაკარგავენ. ყველაფერი აღდგება.")} className="w-full rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
              {t("კლუბის წაშლა")}
            </ConfirmButton>
          </form>
          <p className="text-[11.5px] leading-snug text-neutral-400">{t("წაშლა შესაძლებელია მხოლოდ ისტორიის არმქონე კლუბისთვის; სხვა შემთხვევაში გათიშეთ.")}</p>
        </div>
      </section>
      </div>
      </div>
    </div>
  );
}
