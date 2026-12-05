import Link from "next/link";
import { requestReset } from "./actions";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("პაროლის აღდგენა — GNDSF") };
}

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  const t = await getT();
  const { sent } = await searchParams;
  return (
    <div data-auth-page className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-2xl border border-line bg-coal p-8 shadow-sm md:p-10">
        <h1 className="heading-display text-center text-2xl">{t("პაროლის აღდგენა")}</h1>
        {sent ? (
          <p className="mt-6 text-center text-sm text-smoke">
            {t("თუ ეს ელფოსტა რეგისტრირებულია, მასზე აღდგენის ბმული გაიგზავნა. შეამოწმეთ ფოსტა (Spam-იც).")}
          </p>
        ) : (
          <form action={requestReset} className="mt-6 space-y-5">
            <div>
              <label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-smoke">{t("ელფოსტა")}</label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                className="mt-2 w-full rounded-lg border border-line bg-transparent px-4 py-3 text-sm outline-none transition-colors focus:border-[#8B1E0F]"
              />
            </div>
            <button className="w-full rounded-full bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] px-6 py-3.5 text-[15px] font-bold text-white transition-colors hover:from-[#B83A14] hover:to-[#8B1E0F]">
              {t("ბმულის გაგზავნა")}
            </button>
          </form>
        )}
        <p className="mt-6 text-center text-xs text-smoke">
          <Link href="/login" className="font-semibold underline underline-offset-2">{t("შესვლის გვერდზე დაბრუნება")}</Link>
        </p>
      </div>
    </div>
  );
}
