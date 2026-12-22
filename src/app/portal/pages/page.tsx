import Link from "next/link";
import { ChevronRight, Clapperboard, ExternalLink, FileText, LayoutTemplate, Radio } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import { requireCap } from "@/lib/rbac";
import { db } from "@/lib/db";
import { GC_STREAM_KEY, gcLiveNow, GC_END } from "@/lib/live";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("გვერდები") };
}

// Extra site pages that have something to fill in (live stream link, legal text…).
export default async function PagesIndex() {
  const t = await getT();
  await requireCap("PAGES_MANAGE");
  const rows = await db.siteSetting.findMany({ where: { key: { in: [GC_STREAM_KEY, "terms.text"] } } });
  const val = (k: string) => rows.find((r) => r.key === k)?.value?.trim() ?? "";
  const stream = val(GC_STREAM_KEY);
  const terms = val("terms.text");
  const over = new Date() >= GC_END;
  const videoCount = await db.video.count({ where: { published: true } }).catch(() => 0);

  const pages = [
    {
      href: "/portal/pages/videos",
      public: "/videos",
      icon: Clapperboard,
      title: t("ვიდეო არქივი"),
      desc: t("ტურნირებისა და ღონისძიებების ჩანაწერები YouTube-იდან."),
      status: videoCount ? { text: `${videoCount} ${t("ვიდეო")}`, tone: "green" } : { text: t("ცარიელია"), tone: "amber" },
    },
    {
      href: "/portal/pages/georgia-cup-2026",
      public: "/georgia-cup-2026",
      icon: Radio,
      title: t("საქართველოს თასი 2026 — ტრანსლაცია"),
      desc: t("YouTube-ის ეთერის ბმული პირდაპირი ტრანსლაციის გვერდზე."),
      status: over
        ? { text: t("დასრულდა"), tone: "neutral" }
        : stream
          ? { text: gcLiveNow() ? t("ეთერშია") : t("ბმული ჩასმულია"), tone: "green" }
          : { text: t("ბმული არ არის"), tone: "amber" },
    },
    {
      href: "/portal/pages/terms",
      public: "/terms",
      icon: FileText,
      title: t("წესები და პირობები"),
      desc: t("წესებისა და პირობების ტექსტი — საიტზე და აპში."),
      status: terms ? { text: `${terms.length.toLocaleString("en")} ${t("სიმბოლო")}`, tone: "green" } : { text: t("ცარიელია"), tone: "amber" },
    },
  ];
  const tone: Record<string, string> = {
    green: "bg-green-50 text-green-700",
    amber: "bg-amber-50 text-amber-700",
    neutral: "bg-neutral-100 text-neutral-600",
  };

  return (
    <div>
      <PageTitle icon={LayoutTemplate} subtitle={t("საიტის დამატებითი გვერდები — თითოეულს აქვს თავისი შესავსები ველები.")}>{t("გვერდები")}</PageTitle>
      <ul className="mt-6 grid gap-3 md:grid-cols-2">
        {pages.map((p) => (
          <li key={p.href} className="group relative flex items-start gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm transition-colors hover:border-[#8B1E0F]/30">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
              <p.icon size={21} />
            </span>
            <div className="min-w-0 flex-1">
              <Link href={p.href} className="block text-[15px] font-bold leading-snug text-neutral-900 after:absolute after:inset-0">
                {p.title}
              </Link>
              <p className="mt-0.5 text-[12.5px] leading-snug text-neutral-500">{p.desc}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${tone[p.status.tone]}`}>{p.status.text}</span>
                <a href={p.public} target="_blank" rel="noopener" className="relative z-10 inline-flex items-center gap-1 text-[12px] font-medium text-neutral-500 hover:text-[#8B1E0F]">
                  gndsf.ge{p.public} <ExternalLink size={12} />
                </a>
              </div>
            </div>
            <ChevronRight size={18} className="mt-3 shrink-0 text-neutral-300 group-hover:text-[#8B1E0F]" />
          </li>
        ))}
      </ul>
    </div>
  );
}
