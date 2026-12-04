import { redirect } from "next/navigation";

export default async function IndividualRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/seminars/${slug}?tab=individual#register`);
}
