import AthleteTabs from "./AthleteTabs";
import OfflineCardSync from "@/components/OfflineCardSync";
import { getT } from "@/lib/i18n/server";

export default async function AthleteLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <>
      {/* never show the website footer under the athlete screens (also after a soft navigation from the site) */}
      <style>{"body > footer{display:none}"}</style>
      <OfflineCardSync />
      <div className="min-h-screen pb-[calc(84px+env(safe-area-inset-bottom))]">{children}</div>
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
