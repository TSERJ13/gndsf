import { db } from "@/lib/db";

export const GC_STREAM_KEY = "live.gc2026";
// Georgia Cup 2026 runs 19–20 December; the broadcast was moved to Sunday 20 December, 19:00 Tbilisi time.
export const GC_START = new Date("2026-12-20T19:00:00+04:00");
export const GC_END = new Date("2026-12-21T03:00:00+04:00");
export const gcLiveNow = (now = new Date()) => now >= GC_START && now < GC_END;

// YouTube video / live id from any common link form.
export function youtubeId(url: string): string | null {
  const m = url.trim().match(/(?:youtu\.be\/|v=|\/live\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export async function gcStream() {
  const url = (await db.siteSetting.findUnique({ where: { key: GC_STREAM_KEY } }).catch(() => null))?.value?.trim() ?? "";
  return { url, id: url ? youtubeId(url) : null };
}
