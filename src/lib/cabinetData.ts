import { cache } from "react";
import { db } from "@/lib/db";
import { requireAthlete } from "@/lib/rbac";

// Everything the athlete cabinet screens need, loaded once per request
// (the layout and the pages share it through React's cache).
export const loadCabinet = cache(async () => {
  const user = await requireAthlete();
  const athlete = await db.athlete.findUniqueOrThrow({
    where: { id: user.athleteId },
    include: {
      clubMemberships: { include: { club: true }, orderBy: { startDate: "desc" } },
      asLeader: { include: { follower: true }, orderBy: { startDate: "desc" } },
      asFollower: { include: { leader: true }, orderBy: { startDate: "desc" } },
      rankingPoints: {
        where: { validUntil: { gte: new Date() } },
        include: { result: { include: { entry: { include: { event: { include: { competition: true } } } } } } },
        orderBy: { earnedAt: "desc" },
      },
      documents: { orderBy: { createdAt: "desc" } },
    },
  });

  // rankings where this athlete appears — solo or via an active partnership
  const rankings = await db.rankingEntry.findMany({
    where: {
      OR: [
        { athleteId: athlete.id },
        { partnership: { endDate: null, OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } },
      ],
    },
    include: { partnership: { include: { leader: true, follower: true } } },
    orderBy: { position: "asc" },
  });

  const entries = await db.entry.findMany({
    where: {
      OR: [
        { athleteId: athlete.id },
        { partnership: { OR: [{ leaderId: athlete.id }, { followerId: athlete.id }] } },
      ],
    },
    include: {
      event: { include: { competition: true } },
      partnership: { include: { leader: true, follower: true } },
      club: true,
      result: true,
    },
    orderBy: { event: { competition: { startDate: "desc" } } },
  });

  const activePoints = athlete.rankingPoints.reduce((s, p) => s + p.points, 0);
  const currentClub = athlete.clubMemberships.find((m) => !m.endDate)?.club;
  const activePartner = [
    ...athlete.asLeader.filter((p) => !p.endDate).map((p) => p.follower),
    ...athlete.asFollower.filter((p) => !p.endDate).map((p) => p.leader),
  ][0];
  const bestPlacement = entries.reduce<number | null>(
    (best, e) => (e.result && (best === null || e.result.placement < best) ? e.result.placement : best),
    null,
  );
  return { user, athlete, rankings, entries, activePoints, currentClub, activePartner, bestPlacement };
});
