import { db } from "@/lib/db";
import { matchesAll } from "@/lib/textMatch";

export { matchesAll };

/**
 * Ids of active, approved athletes whose name or GID matches q — "giorgi
 * lomidze" finds გიორგი ლომიძე even when no English name was entered.
 */
export async function athleteIdsMatching(q: string): Promise<string[]> {
  const all = await db.athlete.findMany({
    where: { isActive: true, status: "APPROVED" },
    select: { id: true, firstName: true, lastName: true, firstNameEn: true, lastNameEn: true, gid: true },
  });
  return all.filter((a) => matchesAll(q, [a.firstName, a.lastName, a.firstNameEn, a.lastNameEn, a.gid])).map((a) => a.id);
}
