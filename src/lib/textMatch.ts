import { toLatin } from "@/lib/translit";

const norm = (x: string | null | undefined) => (x ?? "").toLowerCase();

/**
 * Search match used by every search box: each word of q must appear somewhere
 * in the texts, in Georgian or Latin letters ("giorgi lomidze" finds
 * "გიორგი ლომიძე", "ლომიძე გიორგი" too). An empty q matches everything.
 */
export function matchesAll(q: string, texts: (string | null | undefined)[]) {
  const words = q.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const h = texts.flatMap((x) => [norm(x), norm(toLatin(x ?? ""))]).join(" | ");
  return words.every((w) => h.includes(norm(w)) || h.includes(norm(toLatin(w))));
}
