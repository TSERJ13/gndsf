import Select from "@/components/Select";
import PageTitle from "@/components/portal/PageTitle";
import { FileText } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { uploadDocument, deleteDocument } from "./actions";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("დოკუმენტები · ადმინი") };
}

export default async function AdminDocuments({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const t = await getT();
  await requireRole(REGISTRY_ADMINS);
  const { ok, error } = await searchParams;
  const docs = await db.document.findMany({ orderBy: { createdAt: "desc" } });

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div>
      <PageTitle icon={FileText} subtitle={t("წესდება, რეგლამენტები, ფორმები — PDF ფაილები საჯარო გვერდისთვის.")}>{t("დოკუმენტები")}</PageTitle>
      {ok && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {ok === "uploaded" ? t("დოკუმენტი აიტვირთა — უკვე ჩანს საიტზე.") : t("დოკუმენტი წაიშალა.")}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error === "type"
            ? t("მხოლოდ PDF ფაილია დაშვებული.")
            : error === "size"
              ? t("ფაილი 15 MB-ზე დიდია.")
              : error === "storage"
                ? t("ფაილების საცავი არ არის კონფიგურირებული — Vercel-ში შექმენით Blob store (Storage → Create).")
                : t("სათაური და ფაილი სავალდებულოა.")}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ul className="h-fit divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <a href={d.fileUrl} target="_blank" className="text-sm font-medium hover:underline">
                  {d.title}
                </a>
                <div className="mt-0.5 text-xs text-neutral-500">
                  {d.category} · {fmtDate(d.createdAt, t.lang)}
                </div>
              </div>
              <form action={deleteDocument}>
                <input type="hidden" name="id" value={d.id} />
                <button className="rounded border border-red-200 px-3 py-1 text-xs text-red-700 hover:bg-red-50">
                  {t("წაშლა")}
                </button>
              </form>
            </li>
          ))}
          {docs.length === 0 && <li className="px-4 py-6 text-sm text-neutral-500">{t("დოკუმენტები არ არის.")}</li>}
        </ul>

        <form action={uploadDocument} className="h-fit rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("ატვირთვა")}</h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className={label} htmlFor="title">{t("სათაური")}</label>
              <input id="title" name="title" required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="category">{t("კატეგორია")}</label>
              <Select id="category" name="category" className={input}>
                <option value="წესდება">{t("წესდება")}</option>
                <option value="რეგლამენტი">{t("რეგლამენტი")}</option>
                <option value="ფორმები">{t("ფორმები")}</option>
                <option value="სხვა">{t("სხვა")}</option>
              </Select>
            </div>
            <div>
              <label className={label} htmlFor="file">{t("PDF ფაილი (მაქს. 15 MB)")}</label>
              <input id="file" name="file" type="file" accept="application/pdf" required className={`${input} file:mr-3 file:rounded file:border-0 file:bg-neutral-100 file:px-3 file:py-1`} />
            </div>
            <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
              {t("ატვირთვა")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
