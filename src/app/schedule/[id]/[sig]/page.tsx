import { notFound } from "next/navigation";
import { verifyScheduleSig } from "@/lib/seminar-share";
import ScheduleView from "../../ScheduleView";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სემინარის განრიგი"), robots: { index: false, follow: false, nocache: true } };
}

export default async function SchedulePage({
  params, searchParams,
}: {
  params: Promise<{ id: string; sig: string }>;
  searchParams: Promise<{ tab?: string; day?: string; view?: string }>;
}) {
  const { id, sig } = await params;
  if (!verifyScheduleSig(id, sig)) notFound();
  return <ScheduleView where={{ id }} sp={await searchParams} showNames />;
}
