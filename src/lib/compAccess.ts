import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAnyUser, RESULT_ADMINS, type SessionUser } from "@/lib/rbac";

// Who may run a tournament's registration (categories, entries, payments,
// reports): federation result admins, or the organizer assigned to it.
export async function compAccess(user: SessionUser, competitionId: string): Promise<"manage" | "organize" | null> {
  if ((RESULT_ADMINS as string[]).includes(user.role)) return "manage";
  if (user.role === "SEMINAR_ORGANIZER") {
    const c = await db.competition.findFirst({ where: { id: competitionId, organizerId: user.id }, select: { id: true } });
    if (c) return "organize";
  }
  return null;
}

export async function requireCompAccess(competitionId: string) {
  const user = await requireAnyUser();
  const access = await compAccess(user, competitionId);
  if (!access) redirect(user.role === "SEMINAR_ORGANIZER" ? "/portal/tournaments" : "/portal");
  return { user, access };
}
