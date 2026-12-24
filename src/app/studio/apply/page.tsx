import { redirect } from "next/navigation";
import ApplyForm from "./ApplyForm";
import { STUDIO_APPLY_OPEN } from "@/lib/flags";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  // shared privately: keep it out of search engines
  return { title: t("სტუდიის რეგისტრაცია"), robots: { index: false, follow: false } };
}

// Short form: only what the federation needs to decide. English name and
// address the studio adds later in its panel settings.
export default async function StudioApplyPage() {
  if (!STUDIO_APPLY_OPEN) redirect("/");
  const t = await getT();
  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-8">
      <h1 className="text-center text-[24px] font-bold text-gray-900 md:text-[28px]">{t("სტუდიის რეგისტრაცია")}</h1>
      <ApplyForm />
    </div>
  );
}
