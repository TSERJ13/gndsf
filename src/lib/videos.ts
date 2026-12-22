import { db } from "@/lib/db";
import { youtubeId } from "@/lib/live";

export { youtubeId };

export async function publishedVideos() {
  return db.video
    .findMany({ where: { published: true }, orderBy: [{ eventDate: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }] })
    .catch(() => []);
}

export const videoTitle = (v: { title: string; titleEn: string | null }, lang: string) => (lang === "en" && v.titleEn ? v.titleEn : v.title);
