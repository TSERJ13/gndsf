import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import DressExplorer from "@/components/dress/DressExplorer";
import JuvenileBuilder from "@/components/dress/JuvenileBuilder";
import { COLORS, COVERAGE, GENERAL, SANCTION, TASTE, type L } from "@/lib/dressRules";
import { Ban, ChevronLeft, FileText, Palette, Scale, ShieldCheck, Shirt } from "lucide-react";

export async function generateMetadata() {
  const t = await getT();
  return {
    title: t.lang === "en" ? "Dress regulations" : "ჩაცმის წესები",
    description: t.lang === "en" ? "WDSF dress regulations with the official figures: what juveniles, juniors and adults may wear in Standard and Latin, and a juvenile dress checker." : "WDSF-ის ჩაცმის წესები ოფიციალური ნახატებით: რა უნდა ეცვათ იუვენალებს, იუნიორებს და უფროსებს სტანდარტსა და ლათინურში, და იუვენალის კაბის შემოწმება.",
  };
}

export default async function DressCodePage() {
  const t = await getT();
  const en = t.lang === "en";
  const tx = (l: L) => (en ? l.en : l.ka);
  const H = ({ icon: I, children, sub }: { icon: typeof Shirt; children: React.ReactNode; sub?: string }) => (
    <div className="mb-5 flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><I size={20} /></span>
      <div>
        <h2 className="text-[22px] font-bold leading-tight text-neutral-900 md:text-[26px]">{children}</h2>
        {sub && <p className="mt-1 text-[14px] text-neutral-500">{sub}</p>}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 md:px-6 md:pt-10">
      <Link href="/documents" className="inline-flex items-center gap-1 text-[13px] font-semibold text-neutral-500 hover:text-[#8B1E0F]">
        <ChevronLeft size={16} />
        {en ? "Rules and regulations" : "წესები და რეგულაციები"}
      </Link>
      <header className="mt-4 max-w-3xl">
        <div className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#8B1E0F]">WDSF Dress Regulations</div>
        <h1 className="mt-2 text-3xl font-light uppercase tracking-wide text-black md:text-[42px]">{en ? "Dress regulations" : "ჩაცმის წესები"}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-neutral-600">
          {en
            ? "Choose the age group, gender and discipline — the WDSF figure shows what may be worn, and the cards show what is allowed or not."
            : "აირჩიეთ ასაკი, სქესი და დისციპლინა — WDSF-ის ნახატი გაჩვენებთ, რა უნდა ეცვას სპორტსმენს, ბარათები კი — რა არის დაშვებული და რა აკრძალული."}
        </p>
      </header>

      <section className="mt-8">
        <DressExplorer />
      </section>

      <section className="mt-16">
        <H icon={Shirt} sub={en ? "Pick the neckline, sleeves and skirt from the WDSF drawings, then length, colour and fabric — the checker tells you whether the dress is allowed." : "აირჩიეთ ყელი, სახელო და ქვედაბოლო WDSF-ის ნახატებიდან, შემდეგ სიგრძე, ფერი და ქსოვილი — შემოწმება გეტყვით, დაშვებულია თუ არა კაბა."}>
          {en ? "Build and check a juvenile dress" : "ააწყვე და შეამოწმე იუვენალის კაბა"}
        </H>
        <JuvenileBuilder />
      </section>

      <section className="mt-16 grid gap-8 lg:grid-cols-2">
        <div>
          <H icon={ShieldCheck}>{en ? "General rules" : "ზოგადი წესები"}</H>
          <ol className="space-y-2">
            {GENERAL.map((g, i) => (
              <li key={i} className="flex gap-3 rounded-2xl border border-neutral-200 bg-white p-3.5 text-[14px] leading-relaxed text-neutral-700">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[12px] font-bold text-neutral-600">{i + 1}</span>
                <span>{tx(g)}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-8">
          <div>
            <H icon={Ban}>{en ? "Coverage for girls and ladies" : "დაფარვის წესები გოგონებისთვის"}</H>
            <div className="mb-3 grid grid-cols-2 gap-2.5">
              {[
                { src: "/dress/wdsf/cover-ok.png", ok: true, t: en ? "Minimum coverage" : "მინიმალური დაფარვა" },
                { src: "/dress/wdsf/cover-no.png", ok: false, t: en ? "Not permitted" : "დაუშვებელია" },
              ].map((x) => (
                <figure key={x.src} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.src} alt={x.t} className="h-36 w-full object-cover grayscale" />
                  <figcaption className={`flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-semibold ${x.ok ? "text-green-700" : "text-red-700"}`}>
                    {x.ok ? <ShieldCheck size={14} /> : <Ban size={14} />}
                    {x.t}
                  </figcaption>
                </figure>
              ))}
            </div>
            <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              {COVERAGE.map((c, i) => (
                <li key={i} className="px-4 py-3 text-[14px] leading-relaxed text-neutral-700">{tx(c)}</li>
              ))}
            </ul>
          </div>
          <div>
            <H icon={Scale}>{en ? "Good taste and sanctions" : "გემოვნება და სანქციები"}</H>
            <div className="space-y-2">
              <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[14px] leading-relaxed text-amber-900">{tx(TASTE)}</p>
              <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[14px] leading-relaxed text-red-900">{tx(SANCTION)}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-16">
        <H icon={Palette} sub={en ? "Codes used in the official WDSF tables." : "კოდები, რომლებიც WDSF-ის ოფიციალურ ცხრილებში გვხვდება."}>
          {en ? "Colour codes" : "ფერების აღნიშვნები"}
        </H>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {COLORS.map((c) => (
            <div key={c.code} className="rounded-2xl border border-neutral-200 bg-white p-3.5">
              <div className="flex -space-x-1.5">
                {c.swatch.map((s) => (
                  <span key={s} className="h-7 w-7 rounded-full ring-2 ring-white" style={{ background: s }} />
                ))}
              </div>
              <div className="mt-2 font-mono text-[13px] font-bold text-neutral-900">{c.code}</div>
              <div className="text-[12.5px] leading-snug text-neutral-600">{tx(c.text)}</div>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-14 flex items-start gap-2 text-[12.5px] leading-relaxed text-neutral-400">
        <FileText size={15} className="mt-0.5 shrink-0" />
        {en
          ? "Based on the WDSF Dress Regulations (WDSF AGM, Rome, 12 June 2016); the figures are taken from that document. The official WDSF text prevails."
          : "დაფუძნებულია WDSF-ის ჩაცმის წესებზე (WDSF-ის საერთო კრება, რომი, 2016 წლის 12 ივნისი); ნახატები ამავე დოკუმენტიდანაა. სადავო შემთხვევაში მოქმედებს WDSF-ის ოფიციალური ტექსტი."}
      </p>
    </div>
  );
}
