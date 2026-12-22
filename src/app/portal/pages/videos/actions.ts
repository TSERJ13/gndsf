"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { youtubeId } from "@/lib/live";

const done = (q: string) => {
  revalidatePath("/videos");
  redirect(`/portal/pages/videos?${q}`);
};

export async function addVideo(formData: FormData) {
  await requireCap("PAGES_MANAGE");
  const url = String(formData.get("url") ?? "").trim();
  const id = youtubeId(url);
  if (!id) return done("err=link");
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  if (!title) return done("err=title");
  const titleEn = String(formData.get("titleEn") ?? "").trim().slice(0, 200) || null;
  const date = String(formData.get("date") ?? "").trim();
  await db.video.create({ data: { youtubeId: id, title, titleEn, eventDate: date ? new Date(`${date}T12:00:00Z`) : null } });
  done("ok=1");
}

export async function togglePublish(formData: FormData) {
  await requireCap("PAGES_MANAGE");
  const id = String(formData.get("id"));
  const v = await db.video.findUnique({ where: { id } });
  if (v) await db.video.update({ where: { id }, data: { published: !v.published } });
  done("ok=1");
}

export async function deleteVideo(formData: FormData) {
  await requireCap("PAGES_MANAGE");
  await db.video.delete({ where: { id: String(formData.get("id")) } }).catch(() => null);
  done("ok=1");
}
