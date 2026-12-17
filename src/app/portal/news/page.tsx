import PageTitle from "@/components/portal/PageTitle";
import { ChevronDown, Newspaper, Plus, Trash2 } from "lucide-react";
import ConfirmButton from "@/components/portal/ConfirmButton";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { createNews, deleteNews } from "./actions";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სიახლეები · ადმინი") };
}

export default async function AdminNews({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const t = await getT();
  await requireRole(REGISTRY_ADMINS);
  const { ok, error } = await searchParams;
  const news = await db.news.findMany({ orderBy: { publishedAt: { sort: "desc", nulls: "first" } } });

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  const MSG: Record<string, string> = {
    published: t("სიახლე გამოქვეყნდა — უკვე ჩანს საიტზე."),
    draft: t("შენახულია მონახაზად (საიტზე არ ჩანს)."),
    updated: t("სიახლე განახლდა."),
    deleted: t("სიახლე წაიშალა."),
  };

  return (
    <div>
      <PageTitle icon={Newspaper} count={news.length} subtitle={t("საიტისა და აპის სიახლეები — ქართულად და ინგლისურად.")}>{t("სიახლეები")}</PageTitle>
      {ok && MSG[ok] && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{MSG[ok]}</p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {t("სათაური და ტექსტი სავალდებულოა.")}
        </p>
      )}

      <details id="new" open={news.length === 0 || !!error} className="group mt-6 rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-[15px] font-bold text-neutral-900 [&::-webkit-details-marker]:hidden">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8B1E0F] text-white"><Plus size={18} strokeWidth={2.6} /></span>
          {t("ახალი სიახლე")}
          <ChevronDown size={16} className="ml-auto text-neutral-400 transition-transform group-open:rotate-180" />
        </summary>
        <form action={createNews} className="border-t border-neutral-100 p-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <fieldset className="space-y-3">
              <legend className="mb-1 text-[12px] font-bold uppercase tracking-wider text-[#8B1E0F]">{t("ქართული")}</legend>
              <div>
                <label className={label} htmlFor="title">{t("სათაური")}</label>
                <input id="title" name="title" required className={input} />
              </div>
              <div>
                <label className={label} htmlFor="excerpt">{t("მოკლე ანონსი")}</label>
                <input id="excerpt" name="excerpt" className={input} />
              </div>
              <div>
                <label className={label} htmlFor="body">{t("ტექსტი")}</label>
                <textarea id="body" name="body" rows={9} required className={input} />
              </div>
            </fieldset>
            <fieldset className="space-y-3">
              <legend className="mb-1 text-[12px] font-bold uppercase tracking-wider text-neutral-500">English</legend>
              <div>
                <label className={label} htmlFor="titleEn">{t("სათაური (ინგლ.)")}</label>
                <input id="titleEn" name="titleEn" className={input} />
              </div>
              <div>
                <label className={label} htmlFor="bodyEn">{t("ტექსტი (ინგლ.)")}</label>
                <textarea id="bodyEn" name="bodyEn" rows={12} className={input} />
              </div>
            </fieldset>
          </div>
          <div className="mt-5 grid gap-3 border-t border-neutral-100 pt-5 md:grid-cols-2">
            <div>
              <label className={label} htmlFor="coverFile">{t("ან ატვირთეთ ფოტო")}</label>
              <input id="coverFile" name="coverFile" type="file" accept="image/*" className={`${input} cursor-pointer p-0 file:mr-4 file:rounded-full file:border-0 file:bg-neutral-100 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-neutral-700 hover:file:bg-neutral-200`} />
            </div>
            <div>
              <label className={label} htmlFor="coverUrl">{t("ყდის სურათის ბმული (არასავალდებულო)")}</label>
              <input id="coverUrl" name="coverUrl" type="url" placeholder="https://" className={input} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="publish" defaultChecked className="h-4 w-4 accent-[#8B1E0F]" />
              {t("გამოქვეყნდეს ახლავე")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="notifyPush" defaultChecked className="h-4 w-4 accent-[#8B1E0F]" />
              {t("აპის შეტყობინება (push) ყველას")}
            </label>
            <div className="min-w-[220px]">
              <label className={label} htmlFor="publishedAtOverride">{t("გამოქვეყნების დრო (არასავალდებულო)")}</label>
              <input id="publishedAtOverride" name="publishedAtOverride" type="datetime-local" className={input} />
            </div>
            <button className="ml-auto rounded-xl bg-[#8B1E0F] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#741909]">
              {t("შენახვა")}
            </button>
          </div>
        </form>
      </details>

      <div className="mt-5 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {news.length === 0 && <p className="px-5 py-10 text-center text-[13.5px] text-neutral-500">{t("სიახლეები არ არის.")}</p>}
        <ul className="divide-y divide-neutral-100">
          {news.map((n) => (
            <li key={n.id} className="flex items-center gap-3 pr-3 transition-colors hover:bg-neutral-50">
              <Link href={`/portal/news/${n.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4">
                {n.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={n.coverUrl} alt="" className="h-12 w-[72px] shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-12 w-[72px] shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-300"><Newspaper size={20} /></span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{n.title}</span>
                  <span className="mt-1 flex items-center gap-2 text-[12px] text-neutral-500">
                    {n.publishedAt ? (
                      n.publishedAt > new Date() ? (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-700">{t("დაგეგმილი")} · {fmtDate(n.publishedAt, t.lang)}</span>
                      ) : (
                        <span className="rounded-full bg-green-50 px-2 py-0.5 font-semibold text-green-700">{t("გამოქვეყნებული")} · {fmtDate(n.publishedAt, t.lang)}</span>
                      )
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">{t("მონახაზი")}</span>
                    )}
                    {!n.titleEn && <span className="text-neutral-400">{t("ინგლისური არ აქვს")}</span>}
                  </span>
                </span>
              </Link>
              <form action={deleteNews}>
                <input type="hidden" name="id" value={n.id} />
                <ConfirmButton
                  message={t("წავშალო ეს სიახლე? აღდგენა შეუძლებელია.")}
                  title={t("წაშლა")}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </ConfirmButton>
              </form>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
