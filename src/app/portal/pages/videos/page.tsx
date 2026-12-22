import { Check, Clapperboard, ExternalLink, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import BackLink from "@/components/portal/BackLink";
import ConfirmButton from "@/components/portal/ConfirmButton";
import { requireCap } from "@/lib/rbac";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { fmtDate } from "@/lib/labels";
import { addVideo, deleteVideo, togglePublish } from "./actions";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ვიდეო არქივი") };
}

export default async function VideosEditor({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const t = await getT();
  await requireCap("PAGES_MANAGE");
  const { ok, err } = await searchParams;
  const videos = await db.video.findMany({ orderBy: [{ eventDate: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }] });
  const input = "h-11 w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-[14px] outline-none focus:border-[#8B1E0F]";

  return (
    <div className="max-w-3xl">
      <BackLink href="/portal/pages" label="გვერდები" />
      <PageTitle
        icon={Clapperboard}
        subtitle={t("ტურნირებისა და ღონისძიებების ჩანაწერები YouTube-იდან.")}
        action={
          <a href="/videos" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[13px] font-semibold text-neutral-700 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
            <ExternalLink size={14} /> {t("გვერდის ნახვა")}
          </a>
        }
      >
        {t("ვიდეო არქივი")}
      </PageTitle>

      {ok && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-[13.5px] text-green-800">
          <Check size={16} /> {t("შენახულია.")}
        </p>
      )}
      {err && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13.5px] text-amber-800">
          {err === "link" ? t("ბმულიდან ვიდეოს ID ვერ ამოვიცანი — შეამოწმეთ ბმული.") : t("ჩაწერეთ სათაური.")}
        </p>
      )}

      <form action={addVideo} className="mt-5 space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="text-[14px] font-bold text-neutral-900">{t("ვიდეოს დამატება")}</div>
        <input name="url" required placeholder={t("YouTube-ის ბმული")} className={input} />
        <input name="title" required placeholder={t("სათაური")} className={input} />
        <input name="titleEn" placeholder={t("სათაური ინგლისურად (არასავალდებულო)")} className={input} />
        <div className="flex flex-col gap-3 sm:flex-row">
          <input name="date" type="date" aria-label={t("თარიღი")} className={`${input} sm:max-w-[220px]`} />
          <button className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#8B1E0F] px-6 text-[14px] font-semibold text-white hover:bg-[#741909]">
            <Plus size={16} /> {t("დამატება")}
          </button>
        </div>
      </form>

      <ul className="mt-5 space-y-2.5">
        {videos.map((v) => (
          <li key={v.id} className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`} alt="" className="h-14 w-24 shrink-0 rounded-lg bg-neutral-100 object-cover" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-semibold text-neutral-900">{v.title}</div>
              <div className="text-[12.5px] text-neutral-500">
                {v.eventDate ? fmtDate(v.eventDate, t.lang) : "—"}
                {!v.published && <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-600">{t("დამალულია")}</span>}
              </div>
            </div>
            <form action={togglePublish}>
              <input type="hidden" name="id" value={v.id} />
              <button title={v.published ? t("დამალვა") : t("გამოჩენა")} aria-label={v.published ? t("დამალვა") : t("გამოჩენა")} className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
                {v.published ? <Eye size={17} /> : <EyeOff size={17} />}
              </button>
            </form>
            <form action={deleteVideo}>
              <input type="hidden" name="id" value={v.id} />
              <ConfirmButton message={t("წავშალოთ ეს ვიდეო არქივიდან?")} title={t("წაშლა")} className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-500 hover:bg-red-50 hover:text-red-600">
                <Trash2 size={17} />
              </ConfirmButton>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
