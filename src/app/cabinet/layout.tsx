import Image from "next/image";
import { getT } from "@/lib/i18n/server";
import { loadCabinet } from "@/lib/cabinetData";
import { CATEGORY_LABELS, categoryFor } from "@/lib/labels";
import CabinetTabs from "./CabinetTabs";

export default async function CabinetLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  const { athlete, currentClub } = await loadCabinet();
  return (
    <div className="bg-[#f6f3f1] pb-4">
      {/* the cabinet is a working screen: no website footer under it */}
      <style>{"body > footer{display:none}"}</style>
      <header className="bg-[radial-gradient(120%_90%_at_50%_0%,#8B1E0F_0%,#3d0d06_60%,#170605_100%)] px-4 pb-6 pt-6 text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-white/70 bg-white/15 sm:h-20 sm:w-20">
            {athlete.photoUrl ? (
              <Image src={athlete.photoUrl} alt="" fill className="object-cover" unoptimized />
            ) : (
              <div className="flex h-full items-center justify-center text-2xl font-bold text-white/80">{athlete.firstName[0]}</div>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">{t("სპორტსმენის კაბინეტი")}</div>
            <div className="break-words text-[22px] font-bold leading-tight sm:text-[26px]">{athlete.firstName} {athlete.lastName}</div>
            <div className="mt-0.5 text-[12.5px] text-white/75">
              GID {athlete.gid} · {CATEGORY_LABELS[categoryFor(athlete.birthDate)]}{currentClub && <> · {currentClub.name}</>}
            </div>
          </div>
        </div>
      </header>
      <CabinetTabs
        items={[
          { href: "/cabinet", label: t("მთავარი") },
          { href: "/cabinet/calendar", label: t("კალენდარი") },
          { href: "/cabinet/results", label: t("შედეგები") },
          { href: "/cabinet/rating", label: t("რეიტინგი") },
          { href: "/cabinet/card", label: t("ბარათი") },
          { href: "/cabinet/profile", label: t("პროფილი") },
        ]}
      />
      {children}
    </div>
  );
}
