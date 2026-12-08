import Link from "next/link";
import ApplyForm from "./ApplyForm";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("სტუდიის რეგისტრაცია") };
}

// Short form: only what the federation needs to decide. English name,
// address and logo the studio adds later in its panel settings.
export default async function StudioApplyPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const t = await getT();
  const { ok } = await searchParams;

  if (ok === "submitted") {
    return (
      <div className="mx-auto max-w-md px-4 py-16 md:py-24">
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#8B1E0F]/10">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#8B1E0F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h1 className="mt-5 text-[22px] font-bold text-gray-900">{t("განაცხადი მიღებულია")}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-gray-600">
            {t("დამტკიცებისას ელფოსტაზე მოგივათ შეტყობინება.")}
          </p>
          <Link href="/" className="mt-6 inline-block text-[14px] font-medium text-[#8B1E0F] hover:underline">
            {t("მთავარ გვერდზე")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10 md:py-16">
      <h1 className="text-[26px] font-bold leading-tight text-gray-900 md:text-[30px]">{t("სტუდიის რეგისტრაცია")}</h1>
      <p className="mt-2 text-[15px] text-gray-600">{t("განაცხადს ფედერაცია განიხილავს.")}</p>

      <ApplyForm />
    </div>
  );
}
