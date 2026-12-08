import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn, auth } from "@/auth";
import { getT } from "@/lib/i18n/server";
import PasswordInput from "@/components/PasswordInput";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("შესვლა") };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; set?: string }>;
}) {
  const t = await getT();
  const session = await auth();
  if (session?.user) {
    redirect((session.user as { role?: string }).role === "ATHLETE" ? "/athlete" : "/portal");
  }
  const { error, set } = await searchParams;

  async function login(formData: FormData) {
    "use server";
    try {
      await signIn("credentials", {
        email: formData.get("email"),
        password: formData.get("password"),
        redirectTo: "/portal",
      });
    } catch (e) {
      if (e instanceof AuthError) redirect("/login?error=1");
      throw e; // NEXT_REDIRECT on success
    }
  }

  const field =
    "mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none transition focus:border-[#8B1E0F] focus:bg-white focus:ring-4 focus:ring-[#8B1E0F]/10";

  return (
    <div data-auth-page className="mx-auto flex min-h-[70vh] w-full max-w-[26rem] flex-col justify-center px-4 py-10">
      <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-[0_20px_60px_-30px_rgba(74,14,5,0.35)]">
        <div className="h-1.5 bg-gradient-to-r from-[#4A0E05] via-[#8B1E0F] to-[#c49a5b]" />
        <div className="px-6 pb-7 pt-8 sm:px-9">
          <div className="flex flex-col items-center text-center">
            <Image src="/brand/logo.png" alt="" width={56} height={56} priority />
            <h1 className="mt-3 text-2xl font-bold text-neutral-900">{t("ავტორიზაცია")}</h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-smoke">
              {t("შედით ფედერაციის, კლუბის ან ათლეტის ანგარიშით.")}
            </p>
          </div>
          {set && (
            <p role="status" className="mt-5 rounded-xl border border-green-600/30 bg-green-600/10 px-4 py-3 text-center text-sm font-semibold text-green-700">
              {t("პაროლი შენახულია. შედით ახალი პაროლით.")}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-5 rounded-xl border border-wine/30 bg-wine/5 px-4 py-3 text-center text-sm font-semibold text-wine">
              {t("ელფოსტა ან პაროლი არასწორია. სცადეთ ხელახლა.")}
            </p>
          )}
          <form action={login} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="text-[13px] font-semibold text-neutral-700">
                {t("ელფოსტა")}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="name@example.com"
                className={field}
              />
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor="password" className="text-[13px] font-semibold text-neutral-700">
                  {t("პაროლი")}
                </label>
                <Link href="/forgot-password" className="text-xs font-semibold text-[#8B1E0F] hover:underline">
                  {t("დაგავიწყდათ პაროლი?")}
                </Link>
              </div>
              <PasswordInput
                id="password"
                name="password"
                required
                autoComplete="current-password"
                className={field}
                showLabel={t("პაროლის ჩვენება")}
                hideLabel={t("პაროლის დამალვა")}
              />
            </div>
            <button className="!mt-6 w-full rounded-xl bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] px-6 py-3.5 text-[15px] font-bold text-white shadow-sm transition hover:from-[#B83A14] hover:to-[#8B1E0F]">
              {t("შესვლა")}
            </button>
          </form>
        </div>
        <div className="border-t border-neutral-100 bg-neutral-50 px-6 py-5 text-center sm:px-9">
          <p className="text-xs text-smoke">{t("ჯერ არ ხართ დარეგისტრირებული სტუდია?")}</p>
          <Link href="/studio/apply" className="mt-2.5 block rounded-xl border border-[#8B1E0F]/40 bg-white px-4 py-2.5 text-sm font-bold text-[#8B1E0F] transition hover:border-[#8B1E0F] hover:bg-[#8B1E0F]/5">
            {t("სტუდიის რეგისტრაცია")}
          </Link>
        </div>
      </div>
    </div>
  );
}
