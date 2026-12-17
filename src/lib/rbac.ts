import { auth } from "@/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { rolesWithCapability, can as canCapability, requireCapability } from "@/lib/permissions";
import type { Capability } from "@/lib/permissions";

export type SessionUser = {
  id: string;
  name?: string | null;
  email?: string | null;
  role: Role;
  clubId: string | null;
  athleteId?: string | null;
  permissions?: string[];
  permissionsCustom?: boolean;
};

// Roles allowed to manage the athlete registry (full scope).
// Derived from src/lib/permissions.ts — that file is now the single
// source of truth; these two arrays exist for backward compatibility
// with the many files that already import them by name.
export const REGISTRY_ADMINS: Role[] = rolesWithCapability("CLUB_MANAGE");

// Roles allowed to enter competition results
export const RESULT_ADMINS: Role[] = rolesWithCapability("COMPETITION_RESULT_MANAGE");

// Re-exported so call sites can `import { can } from "@/lib/rbac"` alongside
// the existing requireRole/requireStaff helpers, without a second import line.
export const can = canCapability;
export type { Capability };
export { requireCapability };

// Signed-in user, any role. A seminar organizer only ever works inside
// /portal/seminars, so every registry/club/athlete page (which all start with
// requireUser/requireStaff) bounces them there instead of showing federation data.
export async function requireUser(): Promise<SessionUser> {
  const user = await requireAnyUser();
  if (user.role === "SEMINAR_ORGANIZER") redirect("/portal/seminars");
  return user;
}

export async function requireAnyUser(): Promise<SessionUser> {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const user = session.user as SessionUser;
  // personal permissions live in the DB (not the session) so changes apply immediately
  const row = await db.user
    .findUnique({ where: { id: user.id }, select: { permissions: true, permissionsCustom: true } })
    .catch(() => null);
  return { ...user, permissions: row?.permissions ?? [], permissionsCustom: row?.permissionsCustom ?? false };
}

// Capability gate that returns the full SessionUser (with personal permissions).
export async function requireCap(cap: Capability): Promise<SessionUser> {
  const user = await requireUser();
  if (!canCapability(user, cap)) redirect("/portal");
  return user;
}

// Admin-area gate: athletes belong in their cabinet, not the back office.
export async function requireStaff(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role === "ATHLETE") redirect("/athlete");
  return user;
}

// Back-office shell (layout): federation staff AND seminar organizers.
export async function requireBackoffice(): Promise<SessionUser> {
  const user = await requireAnyUser();
  if (user.role === "ATHLETE") redirect("/athlete");
  return user;
}

export async function requireAthlete(): Promise<SessionUser & { athleteId: string }> {
  const user = await requireUser();
  if (user.role !== "ATHLETE" || !user.athleteId) redirect("/portal");
  return user as SessionUser & { athleteId: string };
}

export async function requireRole(roles: Role[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/portal");
  return user;
}

// CLUB_MANAGER sees only their own club; everyone else sees everything.
export function clubScope(user: SessionUser) {
  return user.role === "CLUB_MANAGER" && user.clubId
    ? { clubId: user.clubId }
    : null;
}
