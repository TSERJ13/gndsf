import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import Link from "next/link";
import { ChevronRight, Download, FileText, ListChecks, Shirt } from "lucide-react";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("წესები და რეგულაციები"), description: t("სპორტული ცეკვების წესები და რეგულაციები: ჩაცმის წესები, WDSF სილაბუსი და ფედერაციის დოკუმენტები.") };
}

export default async function DocumentsPage() {
  const t = await getT();
  const en = t.lang === "en";
  let docs: { id: string; title: string; category: string; fileUrl: string; createdAt: Date }[] = [];
  try {
    docs = await db.document.findMany({ orderBy: [{ category: "asc" }, { createdAt: "desc" }] });
  } catch (err) {
    console.error("DocumentsPage DB error:", err);
  }
  const groups = new Map<string, typeof docs>();
  for (const d of docs) {
    if (!groups.has(d.category)) groups.set(d.category, []);
    groups.get(d.category)!.push(d);
  }

  const guides = [
    {
      href: "/rules/dress-code",
      icon: Shirt,
      tag: "WDSF",
      title: en ? "Dress regulations" : "ჩაცმის წესები",
      text: en ? "What to wear in each age group, with the official figures and a dress checker" : "რა უნდა ეცვას თითოეულ ასაკში და კაბის შემოწმება",
    },
    {
      href: "/rules/syllabus",
      icon: ListChecks,
      tag: "WDSF",
      title: en ? "WDSF Syllabus" : "WDSF სილაბუსი",
      text: en ? "Figures allowed for Juvenile I/II and basic competitions, dance by dance" : "იუვენალებისა და საბაზისო შეჯიბრებების ფიგურები",
    },
  ];

  return (
    <div className="mx-auto max-w-[1000px] px-4 pb-24 pt-6 md:px-6 md:pt-10">
      <header>
        <h1 className="text-[24px] font-light uppercase leading-tight tracking-wide text-black md:text-[40px]">{t("წესები და რეგულაციები")}</h1>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-neutral-500 md:text-[15px]">
          {en
            ? "Competition rules, dress code and the list of allowed figures — in one place."
            : "შეჯიბრების წესები, ჩაცმის წესები და დაშვებული ფიგურები — ერთ ადგილას."}
        </p>
      </header>

      <section className="mt-6 md:mt-8">
        <h2 className="mb-3 text-[12px] font-bold uppercase tracking-[0.16em] text-neutral-400">{en ? "Guides" : "გზამკვლევები"}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {guides.map(({ href, icon: I, tag, title, text }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-[#8B1E0F]/30 hover:shadow-md active:scale-[0.99] md:flex-col md:items-start md:p-5"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F] text-white md:h-14 md:w-14">
                <I size={24} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="mb-1 hidden rounded-md md:inline-block bg-[#8B1E0F]/10 px-1.5 py-px text-[10.5px] font-bold tracking-wider text-[#8B1E0F]">{tag}</span>
                <span className="block text-[16px] font-bold leading-snug text-neutral-900 md:text-[18px]">{title}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-neutral-500">{text}</span>
              </span>
              <ChevronRight size={20} className="shrink-0 text-neutral-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#8B1E0F] md:hidden" />
              <span className="hidden items-center gap-1 text-[13px] font-bold text-[#8B1E0F] md:inline-flex">
                {en ? "Open" : "გახსნა"}
                <ChevronRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {[...groups].map(([category, items]) => (
        <section key={category} className="mt-8 md:mt-10">
          <h2 className="mb-3 text-[12px] font-bold uppercase tracking-[0.16em] text-neutral-400">{category}</h2>
          <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
            {items.map((d) => (
              <li key={d.id}>
                <a href={d.fileUrl} target="_blank" rel="noopener" className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-neutral-50">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
                    <FileText size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-neutral-900">{d.title}</span>
                    <span className="block text-[12px] text-neutral-400">PDF</span>
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F]/10 text-[#8B1E0F]" aria-label={en ? "Download" : "ჩამოტვირთვა"}>
                    <Download size={17} />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
