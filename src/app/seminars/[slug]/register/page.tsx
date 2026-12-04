import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser, isStaff } from "@/lib/seminars";
import RegistrationSection from "../RegistrationSection";
import Banner from "../Banner";

export const dynamic = "force-dynamic";
export const metadata = { title: "რეგისტრაცია · სემინარი" };

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { slug } = await params;
  const { ok, error } = await searchParams;
  const user = await currentUser();

  const seminar = await db.seminar.findUnique({
    where: { slug },
    include: { sessions: { include: { coach: true }, orderBy: { startsAt: "asc" } } },
  });
  if (!seminar || (!seminar.isPublished && !isStaff(user))) notFound();

  return (
    <div className="mx-auto max-w-[900px] px-4 md:px-6 pt-10 pb-24">
      <Link href={`/seminars/${slug}`} className="text-sm text-gray-500 hover:text-black">← {seminar.title}</Link>
      <Banner seminar={seminar} />
      <h1 className="mt-6 text-3xl font-light uppercase tracking-wide text-black">რეგისტრაცია</h1>
      <RegistrationSection seminar={seminar} slug={slug} user={user} ok={ok} error={error} />
    </div>
  );
}
