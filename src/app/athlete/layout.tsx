import AthleteTabs from "./AthleteTabs";
import { getT } from "@/lib/i18n/server";

export default async function AthleteLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <>
      <div className="mx-auto min-h-screen max-w-lg pb-[calc(84px+env(safe-area-inset-bottom))]">{children}</div>
      <AthleteTabs
        items={[
          { href: "/athlete", label: t("მთავარი"), icon: "home" },
          { href: "/athlete/card", label: t("ბარათი"), icon: "card" },
          { href: "/athlete/rating", label: t("რეიტინგი"), icon: "rating" },
          { href: "/athlete/competitions", label: t("შეჯიბრებები"), icon: "trophy" },
          { href: "/athlete/profile", label: t("პროფილი"), icon: "user" },
        ]}
      />
    </>
  );
}
