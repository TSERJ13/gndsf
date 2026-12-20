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

// Facebook video / live link (facebook.com, fb.watch, m.facebook.com).
export function isFacebook(url: string): boolean {
  return /^https?:\/\/(?:[a-z]+\.)?(?:facebook\.com|fb\.watch)\//i.test(url.trim());
}

// Facebook's embeddable player for a video link.
export function facebookEmbed(url: string, autoplay = true): string {
  const q = new URLSearchParams({ href: url.trim(), show_text: "false", width: "1280", height: "720", allowfullscreen: "true" });
  if (autoplay) {
    q.set("autoplay", "true");
    q.set("mute", "true");
  }
  return `https://www.facebook.com/plugins/video.php?${q}`;
}

// Share links (facebook.com/share/v/…, fb.watch/…) redirect to the real video
// address, which is what the embed player needs.
export async function resolveFacebook(url: string): Promise<string> {
  if (!/\/share\/|fb\.watch/i.test(url)) return url;
  try {
    const r = await fetch(url, {
      redirect: "follow",
      headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "accept-language": "en" },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 3600 },
    } as RequestInit);
    const final = r.url;
    if (/\/(videos|watch|reel)\b|[?&]v=\d/.test(final) && !/login/.test(final)) return final.split("#")[0];
    const html = await r.text();
    const og = html.match(/<meta[^>]+property="og:url"[^>]+content="([^"]+)"/i)?.[1]?.replace(/&amp;/g, "&");
    if (og && /\/(videos|watch|reel)\b|[?&]v=\d/.test(og)) return og;
  } catch {}
  return url;
}

export async function gcStream() {
  const url = (await db.siteSetting.findUnique({ where: { key: GC_STREAM_KEY } }).catch(() => null))?.value?.trim() ?? "";
  const fb = url && isFacebook(url) ? await resolveFacebook(url) : null;
  return { url, id: url && !fb ? youtubeId(url) : null, fb };
}
