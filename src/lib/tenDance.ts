// "10 Dance" couple ranking: the couple's Standard points plus its Latin points.
// Derived from the stored Standard/Latin boards, so nothing extra is saved.
export const TEN_DANCE = "TEN";
export const TEN_DANCE_LABEL = "10 Dance";

type Entry = { partnershipId: string | null; ageCategory: string; format: string; totalPoints: number };

/** One row per couple, ranked inside its age category (equal totals share a place). */
export function tenDance<T extends Entry>(entries: T[]) {
  const totals = new Map<string, { entry: T; total: number }>();
  for (const e of entries) {
    if (e.format !== "COUPLE" || !e.partnershipId) continue;
    const key = `${e.ageCategory}|${e.partnershipId}`;
    const row = totals.get(key);
    if (row) row.total += e.totalPoints;
    else totals.set(key, { entry: e, total: e.totalPoints });
  }
  const rows = [...totals.values()];
  return rows
    .map(({ entry, total }) => ({
      entry,
      total,
      position: 1 + rows.filter((o) => o.entry.ageCategory === entry.ageCategory && o.total > total).length,
    }))
    .sort((a, b) => a.position - b.position);
}
