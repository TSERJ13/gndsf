// ── TopTurnier bulk results import ──
// Many category result pages at once (HTML files from TopTurnier's output
// folder, a results website, or pasted text). Each page is turned into the
// same tab-separated text a browser copy produces, parsed with
// parseTopturnier, then matched to a tournament category and its entries.
import { parseTopturnier, type TopturnierParticipant } from "./topturnierParse";
import { bestMatch } from "./nameMatch";
import { toLatin } from "./translit";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

/** HTML → lines, with table cells separated by tabs (like a browser copy). */
export function htmlToText(html: string): string {
  if (!/<[a-z!/]/i.test(html)) return html; // already plain text
  return decode(
    html
      .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, "")
      .replace(/<\/(td|th)>\s*/gi, "\t")
      .replace(/<(br|hr)\b[^>]*>/gi, "\n")
      .replace(/<\/(tr|p|div|h[1-6]|li|table|caption|section|summary|details|button)>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .split("\n")
    .map((l) => l.replace(/[ \u00a0]+/g, " ").replace(/\t /g, "\t").replace(/ \t/g, "\t").replace(/\t+$/, "").trim())
    .join("\n");
}

/** The category title a TopTurnier page shows (its <title> or first heading). */
export function pageTitle(html: string): string {
  const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? /<h[12][^>]*>([\s\S]*?)<\/h[12]>/i.exec(html)?.[1] ?? "";
  return decode(t.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

/** Plain-text paste: one block per category, split where a new page starts. */
export function splitPaste(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  // every TopTurnier page starts with its title and date, then "Competition report"
  const starts = lines.flatMap((l, i) => (/^[–+-]?\s*Competition report\s*$/.test(l.trim()) ? [Math.max(0, i - 2)] : []));
  if (starts.length < 2) return text.trim() ? [text.trim()] : [];
  return starts.map((st, k) => lines.slice(k === 0 ? 0 : st, starts[k + 1] ?? lines.length).join("\n").trim()).filter(Boolean);
}

// Normalised words for comparing a page title with our category names.
function words(s: string): Set<string> {
  const map: Record<string, string> = {
    jun: "junior", juniors: "junior", juv: "juvenile", juveniles: "juvenile", yth: "youth", adults: "adult", adu: "adult",
    lat: "latin", la: "latin", lt: "latin", std: "standard", st: "standard", ii: "2", i: "1", iii: "3",
    ladies: "solo", girls: "solo", s: "solo", couples: "couple", combination: "combi", ten: "10",
  };
  return new Set(
    s
      .toLowerCase()
      .replace(/(\d)\s*-?\s*dance/g, "$1dance")
      .replace(/[^a-z0-9+]+/g, " ")
      .split(/[\s+]+/)
      .filter(Boolean)
      .map((w) => map[w] ?? w),
  );
}

export function titleScore(title: string, cat: { name: string; group: string }): number {
  const a = words(title), b = words(`${cat.name} ${cat.group}`);
  if (!a.size || !b.size) return 0;
  let hit = 0;
  for (const w of a) if (b.has(w)) hit++;
  return hit / Math.max(a.size, 1);
}

type P = { firstName: string; lastName: string; firstNameEn: string | null; lastNameEn: string | null } | null;
export type RegForMatch = { id: string; startNumber: number | null; guestName: string | null; athlete: P; partner: P };
export type MatchedRow = { regId: string; place: number; placeTo: number | null; round: string | null; name: string };

function labels(r: RegForMatch): string[] {
  const one = (a: P) => (a ? [`${a.firstName} ${a.lastName}`, `${a.firstNameEn ?? toLatin(a.firstName)} ${a.lastNameEn ?? toLatin(a.lastName)}`] : []);
  const A = one(r.athlete), B = one(r.partner);
  if (r.guestName) return [r.guestName, toLatin(r.guestName)];
  return B.length ? A.flatMap((x) => B.map((y) => `${x} ${y}`)) : A;
}

/** Start number first, then name; each entry is used once. */
export function matchParticipants(parts: TopturnierParticipant[], regs: RegForMatch[]) {
  const used = new Set<string>();
  const rows: MatchedRow[] = [];
  const missing: string[] = [];
  const cands = regs.map((r) => ({ entryId: r.id, labels: labels(r) }));
  for (const p of parts) {
    let reg = regs.find((r) => r.startNumber != null && r.startNumber === p.startNumber && !used.has(r.id));
    // a start number alone is trusted only when the name does not contradict it
    if (reg && p.name && !bestMatch(toLatin(p.name), [{ entryId: reg.id, labels: labels(reg) }], 0.2)) reg = undefined;
    if (!reg) {
      // names are compared in Latin letters (the matcher drops other scripts)
      const m = bestMatch(toLatin(p.name), cands.filter((c) => !used.has(c.entryId)), 0.5);
      reg = m ? regs.find((r) => r.id === m.entryId) : undefined;
    }
    if (!reg) {
      missing.push(`${p.placementTie ? `${p.placementTie[0]}-${p.placementTie[1]}` : p.placement}. ${p.name}`);
      continue;
    }
    used.add(reg.id);
    rows.push({ regId: reg.id, place: p.placement, placeTo: p.placementTie ? p.placementTie[1] : null, round: p.roundLabel || null, name: p.name });
  }
  return { rows, missing };
}

export function parsePage(text: string) {
  return parseTopturnier(htmlToText(text));
}
