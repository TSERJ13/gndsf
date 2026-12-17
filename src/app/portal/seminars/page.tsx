import PageTitle from "@/components/portal/PageTitle";
import { CalendarDays } from "lucide-react";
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

const input = "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
const label = "text-xs uppercase tracking-wider text-neutral-500";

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

  // an organizer with a single seminar goes straight to it
  if (!manage && seminars.length === 1) redirect(`/portal/seminars/${seminars[0].id}`);

  return (
    <div>
      <PageTitle icon={CalendarDays}>{t("სემინარები და მასტერკლასები")}</PageTitle>
      {ok && <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{t("შესრულდა.")}</p>}
      {error && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{t("სახელი, ქალაქი და თარიღები სავალდებულოა.")}</p>}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ul className="h-fit divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {seminars.length === 0 && <li className="px-4 py-6 text-sm text-neutral-500">{manage ? t("ჯერ არცერთი სემინარი არ არის.") : t("ჯერ არცერთი სემინარი არ გაქვთ მიბმული. დაუკავშირდით ფედერაციას.")}</li>}
          {seminars.map((s) => (
            <li key={s.id}>
              <Link href={`/portal/seminars/${s.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-neutral-50">
                <div>
                  <div className="font-medium">{s.title}</div>
                  <div className="text-xs text-neutral-500">
                    {fmtRange(s.startDate, s.endDate)} · {s.city} · {s._count.registrations} {t("რეგისტრაცია ·")} {s._count.requests} {t("ინდივ. მოთხოვნა")}
                  </div>
                </div>
                <span className={`rounded border px-2 py-0.5 text-xs ${s.isPublished ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                  {s.isPublished ? t("გამოქვეყნებულია") : t("დრაფტი")}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {manage && <form action={createSeminar} className="h-fit space-y-3 rounded-2xl border border-neutral-200 bg-white shadow-sm p-4">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("ახალი სემინარი")}</h2>
          <label className={label}>{t("სახელი (ქართ.) *")}<input name="title" required className={input} /></label>
          <label className={label}>{t("სახელი (ინგლ.)")}<input name="titleEn" className={input} /></label>
          <label className={label}>{t("ქალაქი *")}<input name="city" required defaultValue="თბილისი" className={input} /></label>
          <label className={label}>{t("ადგილი")}<input name="venue" className={input} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className={label}>{t("დაწყება *")}<input name="startDate" type="date" required className={input} /></label>
            <label className={label}>{t("დასრულება *")}<input name="endDate" type="date" required className={input} /></label>
          </div>
          <label className={label}>{t("საკონტაქტო ტელეფონი")}<input name="contactPhone" className={input} /></label>
          <button className="rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">{t("შექმნა (დრაფტად)")}</button>
        </form>}
      </div>
    </div>
  );
}
