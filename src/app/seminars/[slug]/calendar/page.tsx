import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import ScheduleView from "@/app/schedule/ScheduleView";

export const dynamic = "force-dynamic";
export const metadata = { title: "სემინარის განრიგი" };

// Public, readable link: gndsf.ge/seminars/<slug>/calendar. Anyone can open it for a
// published seminar, so individual lessons are shown without participant names.
export default async function PublicCalendarPage({
  params, searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string; day?: string; view?: string }>;
}) {
  const { slug } = await params;
  const s = await db.seminar.findUnique({ where: { slug }, select: { id: true, isPublished: true } });
  if (!s || !s.isPublished) notFound();
  return <ScheduleView where={{ id: s.id }} sp={await searchParams} showNames={false} />;
}
