import PageTitle from "@/components/portal/PageTitle";
import { Newspaper } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { createNews, deleteNews } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "სიახლეები · ადმინი" };

export default async function AdminNews({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireRole(REGISTRY_ADMINS);
  const { ok, error } = await searchParams;
  const news = await db.news.findMany({ orderBy: { publishedAt: { sort: "desc", nulls: "first" } } });

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  const MSG: Record<string, string> = {
    published: "სიახლე გამოქვეყნდა — უკვე ჩანს საიტზე.",
    draft: "შენახულია მონახაზად (საიტზე არ ჩანს).",
    updated: "სიახლე განახლდა.",
    deleted: "სიახლე წაიშალა.",
  };

  return (
    <div>
      <PageTitle icon={Newspaper}>სიახლეები</PageTitle>
      {ok && MSG[ok] && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{MSG[ok]}</p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          სათაური და ტექსტი სავალდებულოა.
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="h-fit divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {news.map((n) => (
            <li key={n.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <Link href={`/portal/news/${n.id}`} className="text-sm font-medium hover:underline">
                  {n.title}
                </Link>
                <div className="mt-0.5 text-xs text-neutral-500">
                  {n.publishedAt ? (
                    <>გამოქვეყნებულია · {fmtDate(n.publishedAt)}</>
                  ) : (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">მონახაზი</span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/portal/news/${n.id}`}
                  className="rounded-lg border border-neutral-300 px-3 py-1 text-xs hover:bg-neutral-50"
                >
                  რედაქტირება
                </Link>
                <form action={deleteNews}>
                  <input type="hidden" name="id" value={n.id} />
                  <button className="rounded border border-red-200 px-3 py-1 text-xs text-red-700 hover:bg-red-50">
                    წაშლა
                  </button>
                </form>
              </div>
            </li>
          ))}
          {news.length === 0 && <li className="px-4 py-6 text-sm text-neutral-500">სიახლეები არ არის.</li>}
        </ul>

        <form action={createNews} className="h-fit rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">ახალი სიახლე</h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className={label} htmlFor="title">სათაური</label>
              <input id="title" name="title" required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="titleEn">სათაური (ინგლ.)</label>
              <input id="titleEn" name="titleEn" className={input} />
            </div>
            <div>
              <label className={label} htmlFor="excerpt">მოკლე ანონსი</label>
              <input id="excerpt" name="excerpt" className={input} />
            </div>
            <div>
              <label className={label} htmlFor="coverUrl">ყდის სურათის ბმული (არასავალდებულო)</label>
              <input id="coverUrl" name="coverUrl" type="url" placeholder="https://" className={input} />
            </div>
            <div>
              <label className={label} htmlFor="coverFile">ან ატვირთეთ ფოტო</label>
              <input id="coverFile" name="coverFile" type="file" accept="image/*" className={`${input} file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-neutral-100 file:text-neutral-700 hover:file:bg-neutral-200 cursor-pointer p-0`} />
            </div>
            <div>
              <label className={label} htmlFor="body">ტექსტი</label>
              <textarea id="body" name="body" rows={8} required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="bodyEn">ტექსტი (ინგლ.)</label>
              <textarea id="bodyEn" name="bodyEn" rows={6} className={input} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="publish" defaultChecked className="h-4 w-4" />
              გამოქვეყნდეს ახლავე
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="notifyPush" defaultChecked className="h-4 w-4" />
              აპის შეტყობინება (push) ყველას
            </label>
            <div>
              <label className={label} htmlFor="publishedAtOverride">გამოქვეყნების დრო (არასავალდებულო)</label>
              <input id="publishedAtOverride" name="publishedAtOverride" type="datetime-local" className={input} />
            </div>
            <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
              შენახვა
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
