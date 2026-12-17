import PageTitle from "@/components/portal/PageTitle";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Clock, Plus, Store, XCircle } from "lucide-react";
import { STUDIO_APPLY_OPEN } from "@/lib/flags";
import { db } from "@/lib/db";
import { requireCapability } from "@/lib/permissions";
import { fmtDate } from "@/lib/labels";
import { approveClubRegistration, rejectClubRegistration } from "./actions";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სტუდიის მოთხოვნები · პორტალი") };
}

export default async function ClubRegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; tab?: string }>;
}) {
  const t = await getT();
  await requireCapability("CLUB_SIGNUP_REVIEW");
  const { ok, error, tab: tabQ } = await searchParams;
  const tab = tabQ === "approved" || tabQ === "rejected" ? tabQ : "pending";

  const [pending, reviewed, clubs] = await Promise.all([
    db.clubRegistration.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
    }),
    db.clubRegistration.findMany({
      where: { status: { not: "PENDING" } },
      orderBy: { reviewedAt: "desc" },
      take: 100,
      include: { reviewedBy: true, createdClub: { select: { id: true } } },
    }),
    db.club.findMany({ select: { name: true } }),
  ]);
  const taken = new Set(clubs.map((c) => c.name.trim().toLowerCase()));
  const approved = reviewed.filter((r) => r.status === "APPROVED");
  const rejected = reviewed.filter((r) => r.status !== "APPROVED");
  const tabs = [
    { key: "pending", label: t("განსახილველი"), n: pending.length, Icon: Clock },
    { key: "approved", label: t("დამტკიცებული"), n: approved.length, Icon: CheckCircle2 },
    { key: "rejected", label: t("უარყოფილი"), n: rejected.length, Icon: XCircle },
  ] as const;
  const shown = tab === "approved" ? approved : rejected;

  return (
    <div className="space-y-6">
      <PageTitle icon={Store} count={pending.length} subtitle={t("სტუდიების განაცხადები რეგისტრაციაზე. დამტკიცებისას კლუბი და მენეჯერის ანგარიში ავტომატურად იქმნება.")}>
        {t("სტუდიის მოთხოვნები")}
      </PageTitle>

      {ok && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-[14px] text-green-800">
          {ok === "approved" ? t("სტუდია დამტკიცდა და კლუბის ანგარიში შეიქმნა.") : t("მოთხოვნა უარყოფილია.")}
        </p>
      )}
      {error === "email" && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[14px] text-red-800">
          {t("ვერ დამტკიცდა: ამ ელფოსტით ანგარიში უკვე არსებობს.")}
        </p>
      )}

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
        {tabs.map(({ key, label, n, Icon }) => (
          <Link
            key={key}
            replace
            scroll={false}
            href={key === "pending" ? "/portal/club-registrations" : `/portal/club-registrations?tab=${key}`}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-[13.5px] font-semibold transition-colors ${
              tab === key ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"
            }`}
          >
            <Icon size={15} />
            {label}
            <span className={`tabular-nums ${tab === key ? "text-white/75" : "text-neutral-400"}`}>{n}</span>
          </Link>
        ))}
      </nav>

      {tab === "pending" && (
      <section>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pending.map((r: (typeof pending)[number]) => (
            <div key={r.id} className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 text-[18px] font-bold text-neutral-400">
                  {r.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.logoUrl} alt="" className="h-full w-full object-contain" />
                  ) : (
                    r.name.trim().charAt(0)
                  )}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[16px] font-bold text-neutral-900">{r.name}</div>
                  <div className="truncate text-[13px] text-neutral-500">{t(r.city)}{r.address ? ` · ${r.address}` : ""}</div>
                </div>
              </div>
              {taken.has(r.name.trim().toLowerCase()) && (
                <div className="mt-3 rounded-lg bg-amber-50 px-3 py-1.5 text-[12px] font-medium text-amber-800">{t("ამ სახელის კლუბი უკვე არსებობს.")}</div>
              )}
              <dl className="mt-4 space-y-1.5 text-[13.5px]">
                <div className="flex justify-between gap-3"><dt className="text-neutral-400">{t("საკონტაქტო")}</dt><dd className="text-right font-medium">{r.contactName}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-neutral-400">{t("ელფოსტა")}</dt><dd className="truncate text-right font-medium">{r.email}</dd></div>
                {r.phone && <div className="flex justify-between gap-3"><dt className="text-neutral-400">{t("ტელეფონი")}</dt><dd className="font-medium">{r.phone}</dd></div>}
                <div className="flex justify-between gap-3"><dt className="text-neutral-400">{t("თარიღი")}</dt><dd className="tabular-nums text-neutral-500">{fmtDate(r.createdAt, t.lang)}</dd></div>
              </dl>
              <div className="mt-auto space-y-2 pt-5">
                <form action={approveClubRegistration}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="w-full rounded-xl bg-green-700 py-2.5 text-[14px] font-bold text-white shadow-sm transition hover:bg-green-800">
                    {t("დამტკიცება")}
                  </button>
                </form>
                <details className="rounded-xl border border-red-200">
                  <summary className="cursor-pointer list-none py-2 text-center text-[13.5px] font-semibold text-red-700 [&::-webkit-details-marker]:hidden">
                    {t("უარყოფა")}
                  </summary>
                  <form action={rejectClubRegistration} className="space-y-2 border-t border-red-100 p-3">
                    <input type="hidden" name="id" value={r.id} />
                    <textarea
                      name="reason"
                      rows={2}
                      placeholder={t("მიზეზი (გაეგზავნება სტუდიას)")}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]"
                    />
                    <button className="w-full rounded-lg bg-red-700 py-2 text-sm font-semibold text-white transition hover:bg-red-800">
                      {t("უარყოფის დადასტურება")}
                    </button>
                  </form>
                </details>
              </div>
            </div>
          ))}
          {pending.length === 0 && (
            <div className="col-span-full flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 bg-white/60 px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-50 text-green-700"><CheckCircle2 size={24} /></span>
              <p className="mt-3 text-[15px] font-bold text-neutral-900">{t("განსახილველი მოთხოვნა არ არის.")}</p>
              <p className="mt-1 max-w-md text-[13px] text-neutral-500">
                {STUDIO_APPLY_OPEN
                  ? t("ახალი განაცხადი აქ გამოჩნდება და მენიუში ბეჯით მოგახსენებთ.")
                  : t("სტუდიის თვითრეგისტრაცია საიტზე ამჟამად დახურულია — ახალ სტუდიას „კლუბები“ გვერდიდან დაამატებთ.")}
              </p>
              {!STUDIO_APPLY_OPEN && (
                <Link href="/portal/clubs" className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#8B1E0F] px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-[#741909]">
                  <Plus size={16} /> {t("ახალი კლუბი")}
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      )}

      {tab !== "pending" && (
        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {shown.map((r) => (
            <li key={r.id} className="flex items-start gap-3 px-4 py-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 text-[15px] font-bold text-neutral-400">
                {r.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.logoUrl} alt="" className="h-full w-full object-contain" />
                ) : (
                  r.name.trim().charAt(0)
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate text-[14.5px] font-semibold text-neutral-900">{r.name}</span>
                  <span className="text-[12.5px] text-neutral-500">{t(r.city)}</span>
                </div>
                <div className="mt-0.5 truncate text-[12.5px] text-neutral-500">{r.contactName} · {r.email}{r.phone ? ` · ${r.phone}` : ""}</div>
                {r.status !== "APPROVED" && r.rejectReason && (
                  <div className="mt-1.5 rounded-lg bg-red-50 px-2.5 py-1.5 text-[12.5px] text-red-800">{t("მიზეზი:")} {r.rejectReason}</div>
                )}
              </div>
              <div className="hidden shrink-0 text-right text-[12px] leading-snug text-neutral-400 sm:block">
                <div className="font-medium text-neutral-600">{r.reviewedBy?.name ?? "—"}</div>
                <div className="tabular-nums">{r.reviewedAt ? fmtDate(r.reviewedAt, t.lang) : "—"}</div>
              </div>
              {r.createdClub && (
                <Link href={`/portal/clubs/${r.createdClub.id}`} className="flex h-9 shrink-0 items-center gap-1 rounded-lg border border-neutral-200 px-3 text-[12.5px] font-semibold text-neutral-700 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
                  {t("კლუბი")} <ChevronRight size={14} />
                </Link>
              )}
            </li>
          ))}
          {shown.length === 0 && <li className="px-4 py-10 text-center text-[14px] text-neutral-500">{t("ჯერ არაფერია.")}</li>}
        </ul>
      )}
    </div>
  );
}
