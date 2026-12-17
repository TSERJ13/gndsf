import { Check, ExternalLink, FileText } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import BackLink from "@/components/portal/BackLink";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { saveTerms } from "../actions";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("წესები და პირობები") };
}

export default async function TermsEditor({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const t = await getT();
  await requireRole(["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT"]);
  const { ok } = await searchParams;
  const text = (await db.siteSetting.findUnique({ where: { key: "terms.text" } }))?.value ?? "";

  return (
    <div className="max-w-4xl">
      <BackLink href="/portal/pages" label="გვერდები" />
      <PageTitle
        icon={FileText}
        subtitle={t("(ტელეფონზე „მეტი“ → „წესები და პირობები“). ცარიელი სტრიქონი ახალ აბზაცს იწყებს. ცარიელს თუ დატოვებთ, ეწერება „მალე დაემატება“.")}
        action={
          <a href="/terms" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[13px] font-semibold text-neutral-700 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
            <ExternalLink size={14} /> {t("გვერდის ნახვა")}
          </a>
        }
      >
        {t("წესები და პირობები")}
      </PageTitle>

      {ok && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-[13.5px] text-green-800">
          <Check size={16} /> {t("შენახულია.")}
        </p>
      )}

      <form action={saveTerms} className="mt-5 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <textarea
          name="terms"
          defaultValue={text}
          rows={22}
          placeholder={t("ჩასვით წესებისა და პირობების ტექსტი…")}
          className="block w-full resize-y border-0 bg-white px-5 py-4 text-[14.5px] leading-relaxed outline-none"
        />
        <div className="sticky bottom-[84px] flex items-center justify-end gap-3 border-t border-neutral-100 bg-white/95 px-5 py-3 backdrop-blur md:bottom-0">
          <button className="rounded-xl bg-[#8B1E0F] px-6 py-2.5 text-[14px] font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
        </div>
      </form>
    </div>
  );
}
