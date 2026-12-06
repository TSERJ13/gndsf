import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";

// Signed-in athlete for the "GNDSF Athletes" app. Staff / club accounts have no
// athlete profile, so they are sent back to the app's sign-in with a notice.
export async function requireAthleteApp() {
  const session = await auth();
  const u = session?.user as { id?: string; role?: string; athleteId?: string | null } | undefined;
  if (!u?.id) redirect("/athlete/login");
  if (u.role !== "ATHLETE" || !u.athleteId) redirect("/athlete/login?error=role");
  return { userId: u.id, athleteId: u.athleteId };
}

export async function loadMe() {
  const { athleteId, userId } = await requireAthleteApp();
  const athlete = await db.athlete.findUniqueOrThrow({
    where: { id: athleteId },
    include: {
      clubMemberships: { where: { endDate: null }, include: { club: true } },
      asLeader: { where: { endDate: null }, include: { follower: true } },
      asFollower: { where: { endDate: null }, include: { leader: true } },
    },
  });
  const club = athlete.clubMemberships[0]?.club ?? null;
  const partner = athlete.asLeader[0]?.follower ?? athlete.asFollower[0]?.leader ?? null;
  return { userId, athlete, club, partner };
}

export const fmtPoints = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
