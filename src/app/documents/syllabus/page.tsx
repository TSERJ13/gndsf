import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import SyllabusExplorer from "@/components/syllabus/SyllabusExplorer";
import { ChevronLeft, Download, Info } from "lucide-react";

export async function generateMetadata() {
  const t = await getT();
  return {
    title: t.lang === "en" ? "WDSF Syllabus — allowed figures" : "WDSF სილაბუსი — დაშვებული ფიგურები",
    description:
      t.lang === "en"
        ? "All 412 figures allowed in WDSF Juvenile I/II and basic-syllabus competitions, for every Standard and Latin dance, with start, finish, timing and notes."
        : "WDSF-ის სილაბუსის ყველა 412 ფიგურა იუვენალ I/II-ისა და საბაზისო შეჯიბრებებისთვის — სტანდარტისა და ლათინოს ყველა ცეკვა, დაწყებით, დასრულებით, ტაიმინგით და შენიშვნებით.",
  };
}

export default async function SyllabusPage() {
  const t = await getT();
  const en = t.lang === "en";
  const rules = en
    ? [
        "Only the figures on this list may be danced. Anything else is not allowed.",
        "Figures may be combined in any order, as long as the notes are respected.",
        "Part of a figure may be danced only where the notes allow it.",
        "A national syllabus may be stricter than this one.",
      ]
    : [
        "შესრულება შეიძლება მხოლოდ ამ სიაში მოცემული ფიგურების. სხვა ფიგურა დაშვებული არ არის.",
        "ფიგურები შეიძლება გააერთიანოთ ნებისმიერი თანმიმდევრობით, თუ შენიშვნები დაცულია.",
        "ფიგურის ნაწილის შესრულება შეიძლება მხოლოდ მაშინ, როცა ამას შენიშვნა უშვებს.",
        "ეროვნული სილაბუსი შეიძლება ამაზე მკაცრი იყოს.",
      ];

  return (
    <div className="mx-auto max-w-[1000px] px-4 pb-24 pt-8 md:px-6 md:pt-10">
      <Link href="/documents" className="inline-flex items-center gap-1 text-[13px] font-semibold text-neutral-500 hover:text-[#8B1E0F]">
        <ChevronLeft size={16} />
        {en ? "Rules and regulations" : "წესები და რეგულაციები"}
      </Link>
      <header className="mt-4">
        <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#8B1E0F]">WDSF Syllabus</div>
        <h1 className="mt-2 text-[28px] font-light uppercase tracking-wide text-black md:text-[42px]">{en ? "Allowed figures" : "დაშვებული ფიგურები"}</h1>
        <p className="mt-3 max-w-2xl text-[14px] leading-relaxed md:text-[15px] text-neutral-600">
          {en
            ? "The list of figures allowed in Juvenile I, Juvenile II and basic-syllabus competitions. Choose the discipline and the dance, or search for a figure by name."
            : "ფიგურების სია, რომლებიც დაშვებულია იუვენალ I, იუვენალ II და საბაზისო (სილაბუსის) შეჯიბრებებზე. აირჩიეთ დისციპლინა და ცეკვა, ან მოძებნეთ ფიგურა სახელით."}
        </p>
      </header>

      <div className="mt-6 grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="rounded-2xl border border-[#8B1E0F]/15 bg-[#8B1E0F]/[0.04] p-4">
          <div className="mb-2 flex items-center gap-2 text-[14px] font-bold text-[#8B1E0F]">
            <Info size={17} />
            {en ? "Main rules" : "მთავარი წესები"}
          </div>
          <ol className="space-y-1.5">
            {rules.map((r, i) => (
              <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-neutral-700 md:text-[14px]">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F] text-[11px] font-bold text-white">{i + 1}</span>
                {r}
              </li>
            ))}
          </ol>
        </div>
        <a
          href="/docs/wdsf-syllabus.pdf"
          download
          className="flex items-center gap-3 self-start rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-[#8B1E0F]/40 md:w-56 md:flex-col md:items-start"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><Download size={20} /></span>
          <span>
            <span className="block text-[14px] font-bold text-neutral-900">{en ? "Original PDF" : "ორიგინალი PDF"}</span>
            <span className="block text-[12.5px] text-neutral-500">{en ? "WDSF, English · 1.8 MB" : "WDSF, ინგლისურად · 1.8 MB"}</span>
          </span>
        </a>
      </div>

      <section className="mt-8">
        <SyllabusExplorer />
      </section>
    </div>
  );
}
