import { Building2 } from "lucide-react";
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
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const t = await getT();
  await requireCapability("CLUB_SIGNUP_REVIEW");
  const { ok, error } = await searchParams;

  const [pending, reviewed, clubs] = await Promise.all([
    db.clubRegistration.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
    }),
    db.clubRegistration.findMany({
      where: { status: { not: "PENDING" } },
      orderBy: { reviewedAt: "desc" },
      take: 15,
      include: { reviewedBy: true },
    }),
    db.club.findMany({ select: { name: true } }),
  ]);
  const taken = new Set(clubs.map((c) => c.name.trim().toLowerCase()));

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
          <Building2 size={22} />
        </span>
        <div>
          <h1 className="text-[24px] font-bold leading-tight text-neutral-900">{t("სტუდიის მოთხოვნები")}</h1>
          <p className="max-w-3xl text-[13px] text-neutral-500">
            {t("დამტკიცებისას იქმნება კლუბი და კლუბის მენეჯერის ანგარიში — სტუდია დაუყოვნებლივ შედის იმ ელფოსტითა და პაროლით, რაც განაცხადში მიუთითა.")}
          </p>
        </div>
      </header>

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

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-[13px] font-bold text-neutral-500">
          {t("განსახილველი")}
          <span className="rounded-full bg-[#8B1E0F] px-2 py-0.5 text-[11px] text-white">{pending.length}</span>
        </h2>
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
            <div className="col-span-full rounded-2xl border border-neutral-200 bg-white py-10 text-center text-[14px] text-neutral-500 shadow-sm">
              {t("განსახილველი მოთხოვნა არ არის.")}
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[13px] font-bold text-neutral-500">{t("ბოლო განხილული")}</h2>
        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {reviewed.map((r: (typeof reviewed)[number]) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
              <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold text-neutral-900">{r.name}</span>
              {r.status === "APPROVED" ? (
                <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-bold text-green-800">{t("დამტკიცებული")}</span>
              ) : (
                <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-800" title={r.rejectReason ?? undefined}>{t("უარყოფილი")}</span>
              )}
              <span className="text-[12.5px] text-neutral-500">{r.reviewedBy?.name ?? "—"}</span>
              <span className="text-[12.5px] tabular-nums text-neutral-400">{r.reviewedAt ? fmtDate(r.reviewedAt, t.lang) : "—"}</span>
              {r.status !== "APPROVED" && r.rejectReason && (
                <span className="basis-full text-[12.5px] text-red-700">{t("მიზეზი:")} {r.rejectReason}</span>
              )}
            </li>
          ))}
          {reviewed.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-neutral-500">{t("ჯერ არაფერია განხილული.")}</li>}
        </ul>
      </section>
    </div>
  );
}
