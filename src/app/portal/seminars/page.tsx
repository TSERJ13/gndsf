import PageTitle from "@/components/portal/PageTitle";
import { GraduationCap, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { can, requireAnyUser } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { fmtRange } from "@/lib/seminars";
import { createSeminar } from "./actions";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სემინარები · ადმინი") };
}

const input = "mt-1 w-full h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm outline-none focus:border-[#8B1E0F]";
const label = "block text-xs uppercase tracking-wider text-neutral-500";

export default async function AdminSeminars({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const t = await getT();
  const user = await requireAnyUser();
  const manage = can(user, "SEMINAR_MANAGE");
  if (!manage && !can(user, "SEMINAR_ORGANIZE")) redirect("/portal");
  const { ok, error } = await searchParams;
  const seminars = await db.seminar.findMany({
    // an organizer sees only the seminars assigned to them
    where: manage ? {} : { organizerId: user.id },
    orderBy: { startDate: "desc" },
    include: { _count: { select: { registrations: true, requests: true } } },
  });

  // a tournament-only organizer belongs on their tournaments
  if (!manage && seminars.length === 0 && (await db.competition.count({ where: { organizerId: user.id } })) > 0) redirect("/portal/tournaments");
  // an organizer with a single seminar goes straight to it
  if (!manage && seminars.length === 1) redirect(`/portal/seminars/${seminars[0].id}`);

  return (
    <div>
      <PageTitle icon={GraduationCap} count={seminars.length} subtitle={t("სემინარები, კონგრესები და მასტერკლასები — რეგისტრაციები, განრიგი და ფინანსები.")}>{t("სემინარები და მასტერკლასები")}</PageTitle>
      {ok && <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{t("შესრულდა.")}</p>}
      {error && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{t("სახელი, ქალაქი და თარიღები სავალდებულოა.")}</p>}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ul className="h-fit divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {seminars.length === 0 && <li className="px-4 py-6 text-sm text-neutral-500">{manage ? t("ჯერ არცერთი სემინარი არ არის.") : t("ჯერ არცერთი სემინარი არ გაქვთ მიბმული. დაუკავშირდით ფედერაციას.")}</li>}
          {seminars.map((s) => {
            const past = s.endDate < new Date();
            return (
            <li key={s.id}>
              <Link href={`/portal/seminars/${s.id}`} className={`flex items-center gap-3 px-4 py-3 hover:bg-neutral-50 ${past ? "opacity-70" : ""}`}>
                <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#8B1E0F]/10 leading-none text-[#8B1E0F]">
                  <span className="text-[17px] font-black tabular-nums">{s.startDate.getUTCDate()}</span>
                  <span className="mt-0.5 text-[10px] font-bold uppercase">{fmtRange(s.startDate, s.startDate).replace(/^\d+\s*/, "").slice(0, 3)}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{s.title}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-neutral-500">{fmtRange(s.startDate, s.endDate)} · {s.city}</span>
                </span>
                <span className="hidden shrink-0 items-center gap-3 text-[12.5px] text-neutral-500 sm:flex">
                  <span title={t("რეგისტრაცია")}><b className="tabular-nums text-neutral-800">{s._count.registrations}</b> {t("რეგ.")}</span>
                  {s._count.requests > 0 && <span><b className="tabular-nums text-neutral-800">{s._count.requests}</b> {t("ინდ.")}</span>}
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${past ? "bg-neutral-100 text-neutral-600" : s.isPublished ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>
                  {past ? t("დასრულდა") : s.isPublished ? t("გამოქვეყნებულია") : t("დრაფტი")}
                </span>
                <ChevronRight size={16} className="shrink-0 text-neutral-300" />
              </Link>
            </li>
            );
          })}
        </ul>

        {manage && <form action={createSeminar} className="h-fit space-y-3 rounded-2xl border border-neutral-200 bg-white shadow-sm p-4">
          <h2 className="flex items-center gap-2 text-[16px] font-bold text-neutral-900"><Plus size={18} className="text-[#8B1E0F]" />{t("ახალი სემინარი")}</h2>
          <label className={label}>{t("სახელი (ქართ.) *")}<input name="title" required className={input} /></label>
          <label className={label}>{t("სახელი (ინგლ.)")}<input name="titleEn" className={input} /></label>
          <label className={label}>{t("ქალაქი *")}<input name="city" required defaultValue="თბილისი" className={input} /></label>
          <label className={label}>{t("ადგილი")}<input name="venue" className={input} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className={label}>{t("დაწყება *")}<input name="startDate" type="date" required className={input} /></label>
            <label className={label}>{t("დასრულება *")}<input name="endDate" type="date" required className={input} /></label>
          </div>
          <label className={label}>{t("საკონტაქტო ტელეფონი")}<input name="contactPhone" className={input} /></label>
          <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#741909]">{t("შექმნა (დრაფტად)")}</button>
        </form>}
      </div>
    </div>
  );
}
