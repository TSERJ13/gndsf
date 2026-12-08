// Ranking points count for one calendar year: 1 January – 31 December (Tbilisi time).
const TBILISI_OFFSET_MS = 4 * 60 * 60 * 1000;

export const seasonYear = (d: Date = new Date()) => new Date(d.getTime() + TBILISI_OFFSET_MS).getUTCFullYear();

export const seasonStart = (year: number = seasonYear()) => new Date(Date.UTC(year, 0, 1) - TBILISI_OFFSET_MS);

/** Last day on which points earned on `earnedAt` still count. */
export const seasonEnd = (earnedAt: Date) => new Date(Date.UTC(seasonYear(earnedAt), 11, 31, 12));

/** Prisma filter for RankingPoint.earnedAt: points of the current year only. */
export const currentSeason = () => {
  const year = seasonYear();
  return { gte: seasonStart(year), lt: seasonStart(year + 1) };
};
