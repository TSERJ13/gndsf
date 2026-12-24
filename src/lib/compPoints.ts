import { getCoupleScore, getSoloScore, type CoupleCategoryKey } from "./points";

// Rating points a tournament category result is worth, per the federation
// tables in points.ts. Returns null when the category has no column in
// those tables (e.g. Pro-Am, Stage, Basic qualifications, mixed Junior 1+2).
export function categoryPoints(
  c: { format: string; name: string; group: string; rated?: boolean; dances?: string },
  place: number,
  participants: number,
): number | null {
  if (c.rated === false) return null;
  if (/\(basic\)/i.test(c.group) || /pro-?am|stage/i.test(c.group)) return null;
  // A B / C final re-dances couples already placed 7th and lower in the main
  // category; their points come from that main result, not again from here.
  if (/\b[B-D]\s*-?\s*final\b/i.test(c.name)) return null;
  try {
    if (c.format === "SOLO") return getSoloScore(participants, Math.min(place, participants));
    if (c.format !== "COUPLE") return null;
    // federation decision: the 10-dance programme (St + Lat, 10 dances) uses the Adult column
    const tenDance = (c.dances ?? "").trim().split(/\s+/).filter(Boolean).length >= 10 || /10-?\s?dance/i.test(`${c.name} ${c.group}`);
    const col = tenDance ? "ADULT" : coupleColumn(`${c.name} ${c.group}`);
    return col ? getCoupleScore(col, place) : null;
  } catch {
    return null;
  }
}

function coupleColumn(s: string): CoupleCategoryKey | null {
  if (/6-?\s?dance/i.test(s)) return "SIX_DANCE";
  if (/rising/i.test(s)) return "RIZING_STAR";
  if (/juvenile/i.test(s)) return "JUVENILE_1_2";
  if (/junior\s*(1|i)\b(?!\s*\+)/i.test(s)) return "JUNIOR_1";
  if (/junior\s*(2|ii)\b/i.test(s)) return "JUNIOR_2";
  if (/youth/i.test(s)) return "YOUTH";
  if (/adult|10-?\s?dance/i.test(s)) return "ADULT";
  return null;
}

// Round a placing belongs to. A round recorded from TopTurnier wins;
// otherwise it is derived from the usual field sizes (final of 6,
// semi of 12, quarter of 24, then doubling).
export function roundLabel(place: number, recorded?: string | null): string {
  if (recorded && recorded.trim()) return recorded.trim();
  if (place <= 6) return "Final";
  if (place <= 12) return "1/2 Final";
  if (place <= 24) return "1/4 Final";
  if (place <= 48) return "1/8 Final";
  if (place <= 96) return "1/16 Final";
  if (place <= 192) return "1/32 Final";
  return "1/64 Final";
}

/** Suggested "counts for the rating" for a category made from a results page title. */
export function defaultRated(title: string): boolean {
  return !/beginner|\b[B-D]\s*-?\s*final\b|\b[12]-?dance\b/i.test(title);
}
