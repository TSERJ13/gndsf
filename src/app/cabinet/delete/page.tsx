import Link from "next/link";
import DeleteAccountSection from "@/components/DeleteAccountSection";
import { getT } from "@/lib/i18n/server";
import { Page } from "../ui";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ანგარიშის წაშლა") };
}

export default async function CabinetDelete({ searchParams }: { searchParams: Promise<{ derror?: string }> }) {
  const t = await getT();
  const { derror } = await searchParams;
  return (
    <Page>
      <Link href="/cabinet/profile" className="block px-1 text-[13px] font-semibold text-[#8B1E0F]">‹ {t("პროფილი")}</Link>
      <div className="[&_section]:mt-0 [&_section]:max-w-none">
        <DeleteAccountSection isAthlete error={derror} backTo="/cabinet/delete" defaultOpen />
      </div>
    </Page>
  );
}
