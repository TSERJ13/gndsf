import Link from "next/link";
import { Bell, Check, ChevronRight } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import BackLink from "@/components/portal/BackLink";
import { requireUser, clubScope } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { loadReminders } from "@/lib/reminders";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("შეხსენებები") };
}

export default async function RemindersPage() {
  const user = await requireUser();
  if (clubScope(user)) redirect("/portal");
  const t = await getT();
  const list = await loadReminders(t);
  return (
    <div className="space-y-5">
      <div className="md:hidden"><BackLink href="/portal" /></div>
      <PageTitle icon={Bell} count={list.length} subtitle={t("მომავალი ღონისძიება, კატეგორიების ცვლილება და რეესტრის ხარვეზები.")}>
        {t("შეხსენებები")}
      </PageTitle>
      {list.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4 text-[15px] text-neutral-600 shadow-sm">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-50 text-green-700"><Check size={16} /></span>
          {t("შეხსენებები არ არის.")}
        </div>
      ) : (
        <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {list.map((r) => (
            <Link key={r.href + r.text} href={r.href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-neutral-50 active:bg-neutral-100">
              <span className={`flex h-9 min-w-9 items-center justify-center whitespace-nowrap rounded-xl px-2 text-[13px] font-black tabular-nums ${r.tone === "warn" ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700"}`}>{r.n}</span>
              <span className="min-w-0 flex-1 text-[15px] leading-snug text-neutral-800">{r.text}</span>
              <ChevronRight size={18} className="shrink-0 text-neutral-300" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
