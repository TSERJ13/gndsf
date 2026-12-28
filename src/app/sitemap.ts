import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

const BASE = "https://www.gndsf.ge";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let athletes: { id: string; updatedAt: Date }[] = [];
  let comps: { id: string; startDate: Date }[] = [];
  let news: { slug: string; publishedAt: Date | null }[] = [];
  let clubs: { id: string }[] = [];
  let videos: { id: string; eventDate: Date | null; createdAt: Date }[] = [];
  let seminars: { slug: string }[] = [];

  try {
    const results = await Promise.all([
      db.athlete.findMany({ where: { isActive: true, status: "APPROVED" }, select: { id: true, updatedAt: true } }),
      db.competition.findMany({ where: { isPublished: true }, select: { id: true, startDate: true } }),
      db.news.findMany({ where: { publishedAt: { not: null } }, select: { slug: true, publishedAt: true } }),
      db.club.findMany({ where: { isActive: true }, select: { id: true } }),
      db.video.findMany({ where: { published: true }, select: { id: true, eventDate: true, createdAt: true } }),
      db.seminar.findMany({ where: { isPublished: true }, select: { slug: true } }),
    ]);
    athletes = results[0];
    comps = results[1];
    news = results[2];
    clubs = results[3];
    videos = results[4];
    seminars = results[5];
  } catch (e) {
    console.warn("⚠️ [Sitemap] DB query failed during generation, returning static pages fallback:", e);
  }

  const staticPages = ["", "/news", "/calendar", "/clubs", "/athletes", "/rankings", "/competitions", "/rules", "/rules/dress-code", "/rules/syllabus", "/contact", "/videos", "/seminars", "/georgia-cup-2026", "/privacy", "/terms"]
    .map((p) => ({ url: `${BASE}${p}`, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.7 }));

  return [
    ...staticPages,
    ...athletes.map((a) => ({
      url: `${BASE}/athletes/${a.id}`,
      lastModified: a.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...comps.map((c) => ({
      url: `${BASE}/competitions/${c.id}`,
      lastModified: c.startDate,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...news.map((n) => ({
      url: `${BASE}/news/${n.slug}`,
      lastModified: n.publishedAt || new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    ...clubs.map((c) => ({ url: `${BASE}/clubs/${c.id}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...videos.map((v) => ({
      url: `${BASE}/videos/${v.id}`,
      lastModified: v.eventDate || v.createdAt,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    ...seminars.map((s) => ({ url: `${BASE}/seminars/${s.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
