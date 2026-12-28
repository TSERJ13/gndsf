import Link from "next/link";
import { STUDIO_APPLY_LINKS } from "@/lib/flags";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "E-CARD — GNDSF" };

// Athletes are registered by their club (federation decision): the
// E-CARD is issued automatically once the federation approves.
export default async function ECardInfoPage() {
  const t = await getT();
  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="heading-display text-3xl">GNDSF E-CARD</h1>
      <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-gray-700">
        <p>{t("ათლეტს რეგისტრაციაში ატარებს მისი კლუბი (სტუდია) — ფედერაციის პორტალიდან.")}</p>
        <ol className="list-decimal space-y-2 pl-6">
          <li>{t("კლუბი ავსებს ათლეტის მონაცემებს და ტვირთავს დოკუმენტს.")}</li>
          <li>{t("ფედერაცია ამოწმებს და ამტკიცებს.")}</li>
          <li>{t("ათლეტი იღებს GID ნომერს და E-CARD-ს, ხოლო ელფოსტაზე — ბმულს პირად კაბინეტში შესასვლელად.")}</li>
        </ol>
        <p>{t("თუ თქვენი სტუდია ჯერ არ არის ფედერაციის წევრი, ჯერ დაარეგისტრირეთ სტუდია.")}</p>
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        {STUDIO_APPLY_LINKS && <Link href="/studio/apply" className="btn-red rounded-full px-6 py-3 text-sm font-bold text-white">
          {t("სტუდიის რეგისტრაცია")}
        </Link>}
        <Link href="/login" className="rounded-full border border-gray-300 px-6 py-3 text-sm font-bold text-black hover:border-black">
          {t("კაბინეტში შესვლა")}
        </Link>
      </div>
    </div>
  );
}
