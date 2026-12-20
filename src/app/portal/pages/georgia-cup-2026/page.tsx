import { Check, ExternalLink, Radio } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import BackLink from "@/components/portal/BackLink";
import { requireCap } from "@/lib/rbac";
import { facebookEmbed, gcStream } from "@/lib/live";
import { getT } from "@/lib/i18n/server";
import { saveStream } from "../actions";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("საქართველოს თასი 2026 — ტრანსლაცია") };
}

export default async function GcPageEditor({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const t = await getT();
  await requireCap("PAGES_MANAGE");
  const { ok } = await searchParams;
  const { url, id, fb } = await gcStream();

  return (
    <div className="max-w-3xl">
      <BackLink href="/portal/pages" label="გვერდები" />
      <PageTitle
        icon={Radio}
        subtitle={t("ცარიელი = „ტრანსლაცია დაიწყება 20 დეკემბერს, 19:00“.")}
        action={
          <a href="/georgia-cup-2026" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[13px] font-semibold text-neutral-700 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
            <ExternalLink size={14} /> {t("გვერდის ნახვა")}
          </a>
        }
      >
        {t("საქართველოს თასი 2026 — ტრანსლაცია")}
      </PageTitle>

      {ok && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-[13.5px] text-green-800">
          <Check size={16} /> {t("შენახულია.")}
        </p>
      )}

      <form action={saveStream} className="mt-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <label htmlFor="stream" className="text-[13px] font-bold text-neutral-900">{t("YouTube-ის ან Facebook-ის ეთერის ბმული")}</label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="stream"
            name="stream"
            defaultValue={url}
            placeholder="https://www.youtube.com/live/… / https://www.facebook.com/…"
            className="h-11 min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-3.5 text-[14px] outline-none focus:border-[#8B1E0F]"
          />
          <button className="h-11 shrink-0 rounded-xl bg-[#8B1E0F] px-6 text-[14px] font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
        </div>
        {url && !id && !fb && <p className="mt-2 text-[12.5px] text-amber-700">{t("ბმულიდან ვიდეოს ID ვერ ამოვიცანი — შეამოწმეთ ბმული.")}</p>}
      </form>

      {(id || fb) && (
        <div className="mt-5 overflow-hidden rounded-2xl border border-neutral-200 bg-black shadow-sm">
          <div className="aspect-video">
            <iframe
              src={fb ? facebookEmbed(fb, false) : `https://www.youtube-nocookie.com/embed/${id}`}
              title="preview"
              className="h-full w-full"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
}
