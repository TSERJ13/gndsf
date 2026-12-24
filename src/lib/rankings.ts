// Derived leaderboards: truncate + rebuild. Idempotent by design.
//
// Rules (agreed with the federation):
// - Separate boards per format × discipline × age category.
// - Solo board: only points from the athlete's SOLO entries in that
//   discipline.
// - Couple board: only points the CURRENT partnership earned together in
//   that discipline. A new couple starts from zero; partners' earlier
//   points stay in their personal history but do not carry over.
// - Only points earned in the current calendar year count (see ./season).
import type { AgeCategory, Discipline, PrismaClient } from "@prisma/client";
import { categoryFor } from "./labels";
import { currentSeason, seasonStart } from "./season";
import { categoryPoints } from "./compPoints";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;
type Row = { partnershipId?: string; athleteId?: string; total: number };

const DISCIPLINES: Discipline[] = ["STANDARD", "LATIN", "TEN_DANCE"];

const STD = new Set(["W", "T", "V", "VW", "F", "Q", "SF"]);
const LAT = new Set(["S", "CHA", "R", "PD", "J"]);

/** Board discipline of a tournament category: from its group name, else its dances. */
export function compDiscipline(c: { name: string; group: string; dances: string }): Discipline | null {
  const g = `${c.group} ${c.name}`;
  if (/combination|st\s*\+\s*l[at]|10-?\s?dance/i.test(g)) return "TEN_DANCE";
  if (/standard|\bst\b/i.test(g)) return "STANDARD";
  if (/latin|\bl[at]\b/i.test(g)) return "LATIN";
  const d = c.dances.toUpperCase().split(/\s+/).filter(Boolean);
  const st = d.some((x) => STD.has(x)), la = d.some((x) => LAT.has(x));
  if (st && la) return "TEN_DANCE";
  if (st) return "STANDARD";
  if (la) return "LATIN";
  return null;
}

/**
 * Points from the tournament system (CompRegistration placings in published
 * categories, current season), keyed "solo|athleteId|disc" and
 * "pair|idA|idB|disc" (ids sorted).
 */
async function tournamentPoints(db: Tx) {
  const season = currentSeason();
  const regs = await db.compRegistration.findMany({
    where: { place: { not: null }, category: { resultsPublished: true }, competition: { isPublished: true } },
    select: {
      athleteId: true, partnerId: true, place: true,
      competition: { select: { startDate: true } },
      category: { select: { id: true, name: true, group: true, dances: true, format: true, day: true, rated: true } },
    },
  });
  const field = new Map<string, number>();
  for (const r of regs) field.set(r.category.id, (field.get(r.category.id) ?? 0) + 1);
  const out = new Map<string, number>();
  for (const r of regs) {
    if (!r.athleteId) continue; // guests count toward the field size only
    const when = r.category.day ?? r.competition.startDate;
    if (when < season.gte || when >= season.lt) continue;
    const disc = compDiscipline(r.category);
    if (!disc) continue;
    const pts = categoryPoints(r.category, r.place!, field.get(r.category.id)!);
    if (!pts) continue;
    let key: string;
    if (r.category.format === "SOLO") key = `solo|${r.athleteId}|${disc}`;
    else if (r.category.format === "COUPLE" && r.partnerId) key = `pair|${[r.athleteId, r.partnerId].sort().join("|")}|${disc}`;
    else continue;
    out.set(key, (out.get(key) ?? 0) + pts);
  }
  return out;
}

export async function recomputeRankings(db: Tx) {
  const earnedAt = currentSeason();

  // Last year's boards don't count as "previous position".
  const previous = await db.rankingEntry.findMany({
    where: { computedAt: { gte: seasonStart() } },
    select: { athleteId: true, partnershipId: true, ageCategory: true, discipline: true, format: true, position: true },
  });
  const prevPos = new Map(
    previous.map((r) => [
      `${r.partnershipId ?? r.athleteId}|${r.ageCategory}|${r.discipline}|${r.format}`,
      r.position,
    ]),
  );

  const extra = await tournamentPoints(db);
  const boards = new Map<string, Row[]>();
  const push = (key: string, row: Row) => {
    if (!boards.has(key)) boards.set(key, []);
    boards.get(key)!.push(row);
  };

  // ── Couple boards ──
  const couples = await db.partnership.findMany({
    where: { endDate: null, leader: { status: "APPROVED", isActive: true }, follower: { status: "APPROVED", isActive: true } },
    include: { leader: true, follower: true },
  });
  for (const p of couples) {
    const cat = categoryFor(new Date(Math.min(+p.leader.birthDate, +p.follower.birthDate)));
    for (const disc of DISCIPLINES) {
      // Both partners get the same points per result; count the leader's
      // rows only, so the couple total equals the table value.
      const agg = await db.rankingPoint.aggregate({
        where: {
          athleteId: p.leaderId,
          earnedAt,
          result: { entry: { partnershipId: p.id, event: { discipline: disc } } },
        },
        _sum: { points: true },
      });
      const total = (agg._sum.points ?? 0) + (extra.get(`pair|${[p.leaderId, p.followerId].sort().join("|")}|${disc}`) ?? 0);
      if (total > 0) push(`${cat}|${disc}|COUPLE`, { partnershipId: p.id, total });
    }
  }

  // ── Solo boards ──
  const soloists = await db.athlete.findMany({
    where: {
      isActive: true,
      status: "APPROVED",
      OR: [
        { soloEntries: { some: {} } },
        { id: { in: [...extra.keys()].filter((k) => k.startsWith("solo|")).map((k) => k.split("|")[1]) } },
      ],
    },
    select: { id: true, birthDate: true },
  });
  for (const a of soloists) {
    const cat = categoryFor(a.birthDate);
    for (const disc of DISCIPLINES) {
      const agg = await db.rankingPoint.aggregate({
        where: {
          athleteId: a.id,
          earnedAt,
          result: { entry: { athleteId: a.id, event: { discipline: disc } } },
        },
        _sum: { points: true },
      });
      const total = (agg._sum.points ?? 0) + (extra.get(`solo|${a.id}|${disc}`) ?? 0);
      if (total > 0) push(`${cat}|${disc}|SOLO`, { athleteId: a.id, total });
    }
  }

  await db.rankingEntry.deleteMany();

  for (const [key, rows] of boards) {
    const [cat, disc, fmt] = key.split("|") as [AgeCategory, Discipline, "SOLO" | "COUPLE"];
    rows.sort((a, b) => b.total - a.total);
    // Competition ranking: equal totals share a position (1, 2, 2, 4…).
    let position = 0;
    let lastTotal: number | null = null;
    await db.rankingEntry.createMany({
      data: rows.map((r, i) => {
        if (r.total !== lastTotal) {
          position = i + 1;
          lastTotal = r.total;
        }
        return {
          ageCategory: cat,
          discipline: disc,
          format: fmt,
          athleteId: r.athleteId,
          partnershipId: r.partnershipId,
          totalPoints: r.total,
          position,
          prevPosition: prevPos.get(`${r.partnershipId ?? r.athleteId}|${cat}|${disc}|${fmt}`) ?? null,
        };
      }),
    });
  }
}
