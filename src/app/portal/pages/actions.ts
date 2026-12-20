"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { GC_STREAM_KEY, isFacebook, resolveFacebook } from "@/lib/live";


// Terms & conditions text (public /terms)
export async function saveTerms(formData: FormData) {
  await requireCap("PAGES_MANAGE");
  const value = String(formData.get("terms") ?? "").slice(0, 100_000);
  await db.siteSetting.upsert({ where: { key: "terms.text" }, create: { key: "terms.text", value }, update: { value } });
  revalidatePath("/terms");
  redirect("/portal/pages/terms?ok=1");
}

// Georgia Cup 2026 live page: the YouTube or Facebook link shown there.
export async function saveStream(formData: FormData) {
  await requireCap("PAGES_MANAGE");
  let value = String(formData.get("stream") ?? "").trim().slice(0, 500);
  if (value && isFacebook(value)) value = (await resolveFacebook(value)).slice(0, 500);
  await db.siteSetting.upsert({ where: { key: GC_STREAM_KEY }, create: { key: GC_STREAM_KEY, value }, update: { value } });
  revalidatePath("/georgia-cup-2026");
  redirect("/portal/pages/georgia-cup-2026?ok=1");
}
