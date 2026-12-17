import PageTitle from "@/components/portal/PageTitle";
import { UserPen } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff, can } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { fmtDate } from "@/lib/labels";
import { approveEditRequest, rejectEditRequest } from "./actions";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("პროფილის შეცვლის მოთხოვნები") };
}

export default async function EditRequestsPage() {
  const t = await getT();
  const user = await requireStaff();

  if (!can(user, "ATHLETE_EDIT_REVIEW")) {
    redirect("/portal");
  }

  const requests = await db.athleteEditRequest.findMany({
    where: { status: "PENDING" },
    include: {
      athlete: true,
      requestedBy: { include: { club: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div>
      <PageTitle icon={UserPen} subtitle={t("სტუდიის მიერ მოთხოვნილი ცვლილებები სპორტსმენის მონაცემებში.")}>{t("მონაცემების ცვლილება")}</PageTitle>
      
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-[12px] font-semibold text-neutral-500 border-b border-neutral-200">
            <tr>
              <th className="px-6 py-4 font-semibold">{t("სპორტსმენი")}</th>
              <th className="px-6 py-4 font-semibold">{t("მოთხოვნილი შეცვლა")}</th>
              <th className="px-6 py-4 font-semibold">{t("ვინ ითხოვს")}</th>
              <th className="px-6 py-4 font-semibold text-right">{t("მოქმედება")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {requests.map((req) => (
              <tr key={req.id} className="hover:bg-neutral-50 transition-colors">
                <td className="px-6 py-4">
                  <div className="font-medium text-neutral-900">{req.athlete.firstName} {req.athlete.lastName}</div>
                  <div className="text-xs text-neutral-500 font-mono mt-0.5">{req.athlete.gid}</div>
                </td>
                <td className="px-6 py-4">
                  <div className="font-bold text-orange-600">{req.firstName} {req.lastName}</div>
                  {(req.firstNameEn || req.lastNameEn) && (
                    <div className="text-xs text-orange-500 mt-0.5">
                      {req.firstNameEn || ""} {req.lastNameEn || ""}
                    </div>
                  )}
                  {req.birthDate && (
                    <div className="text-xs text-orange-500 mt-1 font-medium">
                      {t("დაბადების თარიღი:")} {fmtDate(req.birthDate, t.lang)}
                    </div>
                  )}
                </td>
                <td className="px-6 py-4">
                  <div className="text-neutral-900">{req.requestedBy.name}</div>
                  <div className="text-xs text-neutral-500 mt-0.5">{clubDisplay(req.requestedBy.club) || "—"}</div>
                  <div className="text-xs text-neutral-400 mt-0.5">{fmtDate(req.createdAt, t.lang)}</div>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <form action={rejectEditRequest}>
                      <input type="hidden" name="id" value={req.id} />
                      <button className="rounded px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors">
                        {t("უარყოფა")}
                      </button>
                    </form>
                    <form action={approveEditRequest}>
                      <input type="hidden" name="id" value={req.id} />
                      <button className="rounded-xl bg-[#8B1E0F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#741909] transition-colors shadow-sm">
                        {t("დადასტურება")}
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {requests.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-neutral-500">
                  {t("ახალი მოთხოვნები არ არის.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
