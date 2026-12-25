import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import Link from "next/link";
import { ChevronRight, ListChecks, Shirt } from "lucide-react";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("წესები და რეგულაციები") };
}

export default async function DocumentsPage() {
  const t = await getT();
  let docs: any[] = [];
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
  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-6 pt-10 pb-24">
      <h1 className="text-3xl md:text-4xl lg:text-[40px] font-light uppercase text-black mb-10 tracking-wide">
        {t("წესები და რეგულაციები")}
      </h1>

      <Link href="/documents/dress-code" className="group mb-10 flex items-center gap-4 rounded-2xl border border-neutral-200 bg-gradient-to-r from-[#8B1E0F] to-[#5c1209] p-5 text-white shadow-sm transition hover:shadow-md">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15"><Shirt size={24} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold">{t.lang === "en" ? "Dress regulations" : "ჩაცმის წესები"}</span>
          <span className="block text-[13px] text-white/75">{t.lang === "en" ? "What to wear in each age group, with the official WDSF figures and a dress checker" : "რა უნდა ეცვას თითოეულ ასაკში — WDSF-ის ნახატებით და კაბის შემოწმებით"}</span>
        </span>
        <ChevronRight size={22} className="shrink-0 text-white/70 transition-transform group-hover:translate-x-0.5" />
      </Link>

      <Link href="/documents/syllabus" className="group -mt-6 mb-10 flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:border-[#8B1E0F]/30 hover:shadow-md">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><ListChecks size={24} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold text-neutral-900">{t.lang === "en" ? "WDSF Syllabus" : "WDSF სილაბუსი"}</span>
          <span className="block text-[13px] text-neutral-500">{t.lang === "en" ? "Figures allowed for Juvenile I/II and basic competitions, dance by dance" : "დაშვებული ფიგურები იუვენალებისა და საბაზისო შეჯიბრებებისთვის — ცეკვების მიხედვით"}</span>
        </span>
        <ChevronRight size={22} className="shrink-0 text-neutral-400 transition-transform group-hover:translate-x-0.5" />
      </Link>

      {docs.length === 0 && (
        <p className="mt-10 text-center text-[15px] text-gray-500">{t("სხვა წესები ჯერ არ არის ატვირთული.")}</p>
      )}

      <div className="space-y-12">
        {[...groups].map(([category, items]) => (
          <section key={category}>
            <h2 className="text-lg font-bold text-black mb-4 pb-2 border-b border-gray-200">
              {category}
            </h2>
            <div className="border border-gray-200 overflow-x-auto">
              <table className="w-full text-left text-[14px]">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 font-bold text-black">Document Name</th>
                    <th className="px-4 py-3 font-bold text-black w-24 text-right">Download</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {items.map((d) => (
                    <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-4 font-bold text-black">
                        <a href={d.fileUrl} className="hover:text-[#c49a5b] transition-colors flex items-center gap-2">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400">
                            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
                          {d.title}
                        </a>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <a href={d.fileUrl} download className="inline-flex items-center justify-center text-[#c49a5b] hover:text-[#b0874e] transition-colors">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                          </svg>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
