import Link from "next/link";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

export const revalidate = 3600;

export async function generateMetadata() {
  const t = await getT();
  return { title: t("ჩვენს შესახებ") };
}

async function count<T>(p: Promise<T>, fallback: T) {
  try {
    return await p;
  } catch {
    return fallback;
  }
}

// Plain facts the platform already holds; the federation's own history /
// mission text can replace the lead paragraph later.
export default async function AboutPage() {
  const t = await getT();
  const [athletes, clubs, competitions] = await Promise.all([
    count(db.athlete.count({ where: { isActive: true, status: "APPROVED" } }), 0),
    count(db.club.count({ where: { isActive: true } }), 0),
    count(db.competition.count({ where: { isPublished: true } }), 0),
  ]);

  const what = [
    { href: "/athletes", title: "ათლეტთა რეესტრი და E-CARD", text: "ყოველი ათლეტი ფედერაციის დამტკიცების შემდეგ იღებს GID ნომერს და ელექტრონულ ბარათს." },
    { href: "/competitions", title: "შეჯიბრებები და შედეგები", text: "ტურნირების კალენდარი და ყველა შეჯიბრების შედეგები ერთ ადგილას." },
    { href: "/rankings", title: "ეროვნული რეიტინგი", text: "სოლო და წყვილების რეიტინგი ასაკისა და დისციპლინის მიხედვით, ყოველი ტურნირის შემდეგ." },
    { href: "/seminars", title: "სემინარები და გამოცდები", text: "მასტერკლასები ათლეტებისა და მწვრთნელებისთვის, მსაჯთა სემინარები და საკვალიფიკაციო გამოცდები." },
  ];

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pb-20 pt-8 sm:px-6 lg:pt-16">
      <header className="max-w-3xl">
        <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#8B1E0F]">GNDSF</p>
        <h1 className="mt-2 text-[28px] font-bold leading-tight text-neutral-900 sm:text-[36px]">{t("ჩვენს შესახებ")}</h1>
        <p className="mt-4 text-[16px] leading-relaxed text-neutral-700">
          {t("საქართველოს სპორტცეკვების ეროვნული ფედერაცია აერთიანებს ქვეყნის სპორტული ცეკვის სტუდიებს, ათლეტებსა და მწვრთნელებს. ფედერაცია აწარმოებს ათლეტთა რეესტრს, ატარებს შეჯიბრებებსა და სემინარებს და ითვლის ეროვნულ რეიტინგს.")}
        </p>
      </header>

      <div className="mt-8 grid grid-cols-3 gap-3">
        {[
          [athletes, "ათლეტი", "/athletes"],
          [clubs, "სტუდია", "/clubs"],
          [competitions, "შეჯიბრება", "/competitions"],
        ].map(([n, label, href]) => (
          <Link key={href as string} href={href as string} className="rounded-2xl border border-neutral-200 bg-white p-4 text-center shadow-sm transition-shadow hover:shadow-md sm:p-6">
            <div className="text-[26px] font-black tabular-nums leading-none text-[#8B1E0F] sm:text-[36px]">{n as number}</div>
            <div className="mt-2 text-[13px] font-medium text-neutral-600">{t(label as string)}</div>
          </Link>
        ))}
      </div>

      <h2 className="mt-12 text-[20px] font-bold text-neutral-900">{t("რას ვაკეთებთ")}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {what.map((w) => (
          <Link key={w.href} href={w.href} className="group rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-colors hover:border-[#8B1E0F]">
            <h3 className="flex items-center justify-between gap-3 text-[16px] font-bold text-neutral-900">
              {t(w.title)}
              <span className="text-[#8B1E0F] transition-transform group-hover:translate-x-0.5">→</span>
            </h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-neutral-600">{t(w.text)}</p>
          </Link>
        ))}
      </div>

      <div className="mt-12 flex flex-col gap-3 rounded-2xl bg-[#8B1E0F] p-6 text-white sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[18px] font-bold">{t("კონტაქტი")}</h2>
          <p className="mt-1 text-[14px] text-white/80">{t("თბილისი, ო. ლორთქიფანიძის ქ. #2დ, 0168")} · contact@gndsf.ge</p>
        </div>
        <Link href="/contact" className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-white px-5 text-[14px] font-bold text-[#8B1E0F]">
          {t("დაგვიკავშირდით")}
        </Link>
      </div>
    </div>
  );
}
