import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn, auth } from "@/auth";
import { getT } from "@/lib/i18n/server";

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
    redirect((session.user as { role?: string }).role === "ATHLETE" ? "/cabinet" : "/portal");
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

  return (
    <div data-auth-page className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-coal p-10 md:p-12 shadow-sm">
        <div className="flex flex-col items-center gap-4 text-center">
          <Image src="/brand/logo.png" alt="" width={50} height={50} />
          <h1 className="heading-display text-3xl">{t("ადმინისტრირება")}</h1>
        </div>
        <p className="mt-4 text-center text-sm font-medium text-smoke">
          {t("შედით ფედერაციის, კლუბის ან ათლეტის ანგარიშით.")}
        </p>
        {set && (
          <p className="mt-6 rounded-lg border border-green-600/30 bg-green-600/10 px-4 py-3 text-center text-sm font-semibold text-green-700">
            {t("პაროლი შენახულია. შედით ახალი პაროლით.")}
          </p>
        )}
        {error && (
          <p className="mt-6 rounded-lg border border-wine/40 bg-wine/10 px-4 py-3 text-center text-sm font-semibold text-flame">
            {t("ელფოსტა ან პაროლი არასწორია. სცადეთ ხელახლა.")}
          </p>
        )}
        <form action={login} className="mt-8 space-y-6">
          <div>
            <label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-smoke">
              {t("ელფოსტა")}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className="mt-2 w-full rounded-lg border border-line bg-transparent px-4 py-3 text-sm outline-none transition-colors focus:border-[#8B1E0F]"
            />
          </div>
          <div>
            <label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-smoke">
              {t("პაროლი")}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className="mt-2 w-full rounded-lg border border-line bg-transparent px-4 py-3 text-sm outline-none transition-colors focus:border-[#8B1E0F]"
            />
          </div>
          <button className="mt-2 w-full rounded-full bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] px-6 py-3.5 text-[15px] font-bold text-white transition-colors hover:from-[#B83A14] hover:to-[#8B1E0F] shadow-sm">
            {t("შესვლა")}
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-smoke">
          <Link href="/forgot-password" className="font-semibold underline underline-offset-2">
            {t("დაგავიწყდათ პაროლი?")}
          </Link>
        </p>
        <p className="mt-3 text-center text-xs text-smoke">
          {t("ჯერ არ ხართ დარეგისტრირებული სტუდია?")}{" "}
          <Link href="/studio/apply" className="font-semibold underline underline-offset-2">
            {t("დარეგისტრირდით აქ")}
          </Link>
        </p>
      </div>
    </div>
  );
}
