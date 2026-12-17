import Select from "@/components/Select";
import PageTitle from "@/components/portal/PageTitle";
import { FileText, ExternalLink, PencilLine, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { uploadDocument, deleteDocument, updateDocument } from "./actions";
import ConfirmButton from "@/components/portal/ConfirmButton";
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
          {ok === "uploaded" ? t("დოკუმენტი აიტვირთა — უკვე ჩანს საიტზე.") : ok === "updated" ? t("ცვლილებები შენახულია.") : t("დოკუმენტი წაიშალა.")}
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
        <ul className="h-fit divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {docs.map((d) => (
            <li key={d.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-neutral-50 [&::-webkit-details-marker]:hidden">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[10.5px] font-black text-red-700">PDF</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{d.title}</span>
                    <span className="mt-0.5 block text-[12px] text-neutral-500">{t(d.category)} · {fmtDate(d.createdAt, t.lang)}</span>
                  </span>
                  <a href={d.fileUrl} target="_blank" rel="noopener" title={t("გახსნა")} className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800">
                    <ExternalLink size={16} />
                  </a>
                  <PencilLine size={16} className="text-neutral-400 group-open:text-[#8B1E0F]" />
                </summary>
                <div className="border-t border-neutral-100 bg-neutral-50/60 p-4">
                  <form action={updateDocument} className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
                    <input type="hidden" name="id" value={d.id} />
                    <div>
                      <label className={label}>{t("სათაური")}</label>
                      <input name="title" defaultValue={d.title} required className={input} />
                    </div>
                    <div>
                      <label className={label}>{t("კატეგორია")}</label>
                      <Select name="category" defaultValue={d.category} className="mt-1">
                        <option value="წესდება">{t("წესდება")}</option>
                        <option value="რეგლამენტი">{t("რეგლამენტი")}</option>
                        <option value="ფორმები">{t("ფორმები")}</option>
                        <option value="სხვა">{t("სხვა")}</option>
                      </Select>
                    </div>
                    <button className="h-10 rounded-xl bg-[#8B1E0F] px-5 text-sm font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
                  </form>
                  <form action={deleteDocument} className="mt-3">
                    <input type="hidden" name="id" value={d.id} />
                    <ConfirmButton message={t("წავშალო ეს დოკუმენტი? აღდგენა შეუძლებელია.")} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-[13px] font-semibold text-red-700 hover:bg-red-50">
                      <Trash2 size={14} /> {t("წაშლა")}
                    </ConfirmButton>
                  </form>
                </div>
              </details>
            </li>
          ))}
          {docs.length === 0 && <li className="px-4 py-10 text-center text-sm text-neutral-500">{t("დოკუმენტები არ არის.")}</li>}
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
