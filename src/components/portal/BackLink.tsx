import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getT } from "@/lib/i18n/server";

// "← back" link shown above a portal page title.
export default async function BackLink({ href = "/portal", label = "დაფა" }: { href?: string; label?: string }) {
  const t = await getT();
  return (
    <Link href={href} className="mb-3 inline-flex h-9 items-center gap-1 rounded-xl pr-3 text-[14px] font-semibold text-neutral-500 active:text-neutral-900">
      <ChevronLeft size={20} />
      {t(label)}
    </Link>
  );
}
