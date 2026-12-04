import { redirect } from "next/navigation";

// Registration lives on the seminar page itself.
export default async function RegisterRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/seminars/${slug}#register`);
}
