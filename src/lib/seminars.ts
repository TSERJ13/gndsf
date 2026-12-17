import type { Discipline, SeminarRegStatus, SeminarRequestStatus, SeminarSessionKind } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { can, type SessionUser } from "@/lib/rbac";

export const SEMINAR_TZ = "Asia/Tbilisi";

export const KIND_LABELS: Record<SeminarSessionKind, string> = {
  GROUP_MASTERCLASS: "სემინარი",
  JUDGES_SEMINAR: "მსაჯთა სემინარი",
  QUALIFICATION_EXAM: "საკვალიფიკაციო გამოცდა",
};

export const EXAM_CATEGORIES = [3, 2, 1] as const;
export const examLabel = (c: number | null | undefined) => (c ? `${c} კატეგორია` : "");

export const ROLE_LABELS = {
  ATHLETE: "ათლეტი",
  COACH: "მწვრთნელი",
  JUDGE: "სამსაჯო გამოცდა",
  SEMINAR_JUDGE: "მსაჯი",
} as const;

export const REG_STATUS_LABELS: Record<SeminarRegStatus, string> = {
  PENDING: "განხილვაში",
  CONFIRMED: "დადასტურებული",
  WAITLIST: "მომლოდინე სია",
  CANCELLED: "გაუქმებული",
};

export const REQUEST_STATUS_LABELS: Record<SeminarRequestStatus, string> = {
  PENDING: "განხილვაში",
  SCHEDULED: "დაგეგმილი",
  DECLINED: "უარყოფილი",
  CANCELLED: "გაუქმებული",
};

export const DISCIPLINE_GE: Record<Discipline, string> = {
  STANDARD: "ევროპული (Standard)",
  LATIN: "ლათინოამერიკული (Latin)",
  TEN_DANCE: "10 ცეკვა",
};

export const REG_STATUS_STYLE: Record<SeminarRegStatus | SeminarRequestStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  CONFIRMED: "bg-green-50 text-green-800 border-green-200",
  SCHEDULED: "bg-green-50 text-green-800 border-green-200",
  WAITLIST: "bg-sky-50 text-sky-800 border-sky-200",
  DECLINED: "bg-red-50 text-red-800 border-red-200",
  CANCELLED: "bg-neutral-100 text-neutral-500 border-neutral-200",
};

// Georgia has no DST (UTC+4 year-round), so a wall-clock time typed in a
// <input type="datetime-local"> maps to a fixed offset.
export function parseTbilisi(v: string | null | undefined): Date | null {
  if (!v) return null;
  const m = v.trim().match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2] ?? "00:00"}:00+04:00`);
  return Number.isNaN(+d) ? null : d;
}

// value for <input type="datetime-local"> / <input type="date">
export function toTbilisiInput(d: Date | null | undefined, withTime = true): string {
  if (!d) return "";
  const t = new Date(d.getTime() + 4 * 3600_000).toISOString();
  return withTime ? t.slice(0, 16) : t.slice(0, 10);
}

export function dayKey(d: Date): string {
  return new Date(d.getTime() + 4 * 3600_000).toISOString().slice(0, 10);
}

export const fmtDay = (d: Date, lang: "ka" | "en" = "ka") =>
  new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ka-GE", { weekday: "long", day: "numeric", month: "long", timeZone: SEMINAR_TZ }).format(d);

export const fmtDayShort = (d: Date, lang: "ka" | "en" = "ka") =>
  new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ka-GE", { day: "numeric", month: "long", year: "numeric", timeZone: SEMINAR_TZ }).format(d);

export const fmtTime = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: SEMINAR_TZ }).format(d);

export const fmtDateTime = (d: Date, lang: "ka" | "en" = "ka") => `${fmtDayShort(d, lang)}, ${fmtTime(d)}`;

export function fmtRange(a: Date, b: Date, lang: "ka" | "en" = "ka") {
  const loc = lang === "en" ? "en-GB" : "ka-GE";
  const full = (d: Date) => new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", year: "numeric", timeZone: SEMINAR_TZ }).format(d);
  return dayKey(a) === dayKey(b)
    ? full(a)
    : `${new Intl.DateTimeFormat(loc, { day: "numeric", timeZone: SEMINAR_TZ }).format(a)}–${full(b)}`;
}

export async function currentUser(): Promise<SessionUser | null> {
  const session = await auth();
  const user = (session?.user as SessionUser | undefined) ?? null;
  if (!user) return null;
  const row = await db.user.findUnique({ where: { id: user.id }, select: { permissions: true, permissionsCustom: true } }).catch(() => null);
  return { ...user, permissions: row?.permissions ?? [], permissionsCustom: row?.permissionsCustom ?? false };
}

// Federation staff (can preview unpublished seminars and register after the deadline).
// A seminar organizer is deliberately NOT staff on the public pages.
export function isStaff(user: SessionUser | null) {
  return !!user && user.role !== "ATHLETE" && user.role !== "SEMINAR_ORGANIZER";
}

// Who may open a seminar's back-office page: federation staff with SEMINAR_MANAGE
// see every seminar, an organizer only the ones assigned to them.
export async function seminarAccess(user: SessionUser, seminarId: string): Promise<"manage" | "organize" | null> {
  if (can(user, "SEMINAR_MANAGE")) return "manage";
  if (can(user, "SEMINAR_ORGANIZE")) {
    const s = await db.seminar.findFirst({ where: { id: seminarId, organizerId: user.id }, select: { id: true } });
    if (s) return "organize";
  }
  return null;
}

export async function requireSeminarAccess(seminarId: string) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const access = await seminarAccess(user, seminarId);
  if (!access) redirect("/portal");
  return { user, access };
}

// Athletes the signed-in user may register / request for:
//  ATHLETE      → themselves
//  CLUB_MANAGER → approved athletes with an active membership in their club
//  other staff  → every approved athlete (federation registry)
export async function registrableAthletes(user: SessionUser) {
  const base = { status: "APPROVED" as const, isActive: true };
  if (user.role === "ATHLETE") {
    if (!user.athleteId) return [];
    return db.athlete.findMany({ where: { id: user.athleteId }, include: clubInclude });
  }
  if (user.role === "CLUB_MANAGER") {
    if (!user.clubId) return [];
    return db.athlete.findMany({
      where: { ...base, clubMemberships: { some: { clubId: user.clubId, endDate: null } } },
      include: clubInclude,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
  }
  if (user.role === "REGIONAL_REP") return [];
  return db.athlete.findMany({
    where: base,
    include: clubInclude,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
}

const clubInclude = {
  clubMemberships: { where: { endDate: null }, include: { club: true }, take: 1 },
} as const;

export async function canActForAthlete(user: SessionUser, athleteId: string) {
  const list = await registrableAthletes(user);
  return list.some((a) => a.id === athleteId);
}

export function athleteName(a: { firstName: string; lastName: string }) {
  return `${a.lastName} ${a.firstName}`;
}

export function csvEscape(v: unknown) {
  const s = v == null ? "" : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
