import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn, auth } from "@/auth";
import { getT } from "@/lib/i18n/server";
import LangSwitch from "@/components/LangSwitch";
import AthleteLoginMotion from "@/components/AthleteLoginMotion";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("შესვლა") };
}

export default async function AthleteLogin({ searchParams }: { searchParams: Promise<{ error?: string; deleted?: string }> }) {
  const t = await getT();
  const session = await auth();
  if ((session?.user as { role?: string } | undefined)?.role === "ATHLETE") redirect("/athlete");
  const { error, deleted } = await searchParams;

  async function login(formData: FormData) {
    "use server";
    try {
      await signIn("credentials", { email: formData.get("email"), password: formData.get("password"), redirectTo: "/athlete" });
    } catch (e) {
      if (e instanceof AuthError) redirect("/athlete/login?error=1");
      throw e;
    }
  }

  const input = "mt-1 w-full rounded-xl border border-black/15 bg-white px-4 py-3.5 text-[16px] outline-none focus:border-[#8B1E0F]";
  return (
    <div data-auth-page className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-[calc(env(safe-area-inset-top)+24px)]">
      <AthleteLoginMotion />
      <div data-login-fade className="mb-3 flex justify-end"><LangSwitch tone="light" /></div>
      <div className="flex flex-col items-center text-center">
        <Image data-login-logo src="/brand/athletes-logo.png" alt="GNDSF Athletes" width={113} height={150} priority />
        <h1 className="sr-only">GNDSF Athletes</h1>
        <p data-login-fade className="mt-3 text-[14px] text-neutral-600">{t("სპორტსმენის პირადი ანგარიში")}</p>
      </div>
      {deleted && <p className="mt-6 rounded-xl bg-green-50 px-4 py-3 text-center text-sm font-semibold text-green-700">{t("ანგარიში წაიშალა.")}</p>}
      {error && (
        <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-center text-sm font-semibold text-red-700">
          {error === "role" ? t("ეს აპი მხოლოდ სპორტსმენის ანგარიშებისთვისაა.") : t("ელფოსტა ან პაროლი არასწორია. სცადეთ ხელახლა.")}
        </p>
      )}
      <form data-login-fade action={login} className="mt-6 space-y-4">
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-neutral-500" htmlFor="email">{t("ელფოსტა")}</label>
          <input id="email" name="email" type="email" required autoComplete="email" className={input} />
        </div>
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-neutral-500" htmlFor="password">{t("პაროლი")}</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" className={input} />
        </div>
        <button className="w-full rounded-full bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] py-3.5 text-[16px] font-bold text-white">{t("შესვლა")}</button>
      </form>
      <p data-login-fade className="mt-5 text-center text-sm">
        <Link href="/forgot-password" className="text-neutral-600 underline">{t("დაგავიწყდათ პაროლი?")}</Link>
      </p>
    </div>
  );
}
