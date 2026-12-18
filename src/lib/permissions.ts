// ══════════════════════════════════════════════════════════════════════
// GNDSF — მოდულური უფლებების სისტემა (Capability-based permissions)
//
// ეს ფაილი არის ერთადერთი ადგილი, სადაც წერია "რომელ როლს რისი
// გაკეთება შეუძლია". ყველა დანარჩენი ფაილი (server actions, გვერდები,
// ნავიგაცია) ამ მატრიცას მიმართავს `can()`/`requireCapability()`-ს
// მეშვეობით — აღარ არის საჭირო როლების მასივების გამეორება ყველგან.
//
// მნიშვნელოვანი: ეს მატრიცა აგებულია არსებული (2026 წლის აგვისტოს
// მდგომარეობით) ქცევის ზუსტი ასახვით — არცერთი არსებული უფლება არ
// შეცვლილა/გაფართოვდა შემთხვევით. ერთადერთი დამატებულია საკუთარი
// კლუბის ფარგლებში მოქმედება კლუბის მენეჯერისთვის (*_OWN_CLUB
// კაპაბილითები) და სტუდიის რეგისტრაციის განხილვა.
//
// თუ მომავალში დაგჭირდება უფლების შეცვლა (მაგ. მდივანსაც მივცეთ
// წყვილების შეწყვილება) — საკმარისია მხოლოდ ROLE_CAPABILITIES
// მატრიცის ერთი სტრიქონის შეცვლა, აღარაფერი სხვა ფაილში.
// ══════════════════════════════════════════════════════════════════════

import type { Role } from "@prisma/client";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

export type Capability =
  // კლუბები
  | "CLUB_MANAGE" // შექმნა/რედაქტირება/გათიშვა, პირდაპირი ტრანსფერი
  | "CLUB_SIGNUP_REVIEW" // სტუდიის თვითრეგისტრაციის მოთხოვნების განხილვა
  // სპორტსმენები
  | "ATHLETE_MANAGE_ALL" // ნებისმიერი კლუბის სპორტსმენის რეგისტრაცია + კაბინეტის ანგარიში
  | "ATHLETE_MANAGE_OWN_CLUB" // მხოლოდ საკუთარი კლუბის სპორტსმენის რეგისტრაცია
  | "ATHLETE_EDIT_DIRECT" // პროფილის პირდაპირი რედაქტირება (მოთხოვნის გარეშე)
  | "ATHLETE_EDIT_REQUEST" // რედაქტირების მოთხოვნის გაგზავნა (ნებისმიერი კლუბი)
  | "ATHLETE_EDIT_REQUEST_OWN_CLUB" // რედაქტირების მოთხოვნის გაგზავნა (მხოლოდ თავისი კლუბი)
  | "ATHLETE_EDIT_REVIEW" // რედაქტირების მოთხოვნების დამტკიცება/უარყოფა
  | "ATHLETE_DELETE"
  // წყვილები
  | "PARTNERSHIP_MANAGE_ALL" // ნებისმიერი ორი თავისუფალი სპორტსმენის შეწყვილება/გაყრა
  | "PARTNERSHIP_MANAGE_OWN_CLUB" // მხოლოდ საკუთარი კლუბის ორი სპორტსმენის შეწყვილება/გაყრა
  // ტრანსფერები
  | "TRANSFER_REQUEST" // ტრანსფერის მოთხოვნის შექმნა (ნებისმიერი/საკუთარი კლუბი — page-ში სქოუპდება)
  | "TRANSFER_REVIEW" // ტრანსფერის დამტკიცება/უარყოფა (registry — ნებისმიერი; club manager — საიდანაც გადის)
  // შეჯიბრებები
  | "COMPETITION_VIEW"
  | "COMPETITION_RESULT_MANAGE" // შეჯიბრების/ივენთის შექმნა + შედეგების შეყვანა
  // CMS
  | "NEWS_MANAGE"
  | "CALENDAR_MANAGE"
  | "DOCUMENT_MANAGE"
  | "SEMINAR_MANAGE" // სემინარების/მასტერკლასების მართვა, რეგისტრაციები, ინდივიდუალური მოთხოვნები
  | "SEMINAR_ORGANIZE" // მხოლოდ თავისი სემინარის (Seminar.organizerId) ნახვა, რეგისტრაციები, ექსპორტი
  // E-Card
  | "ECARD_REVIEW"
  // ფოსტა
  | "MAIL_ACCESS"
  // ადმინისტრირება
  | "USER_MANAGE"
  | "SETTINGS_ACCESS"
  | "PAGES_MANAGE" // საიტის დამატებითი გვერდები (ტრანსლაცია, წესები)
  | "PUSH_SEND" // აპის შეტყობინებების გაგზავნა
  | "SMS_SEND" // SMS მენეჯერი: სტუდიებისა და ათლეტებისთვის SMS-ის გაგზავნა
  | "SYSTEM_TOOLS" // სისტემის შემოწმება, ქულების გადათვლა
  | "ATHLETE_APPROVE"; // კლუბის მიერ დამატებული ათლეტის დამტკიცება/დაბრუნება

const ALL_STAFF: Role[] = [
  "SUPER_ADMIN",
  "PRESIDENT",
  "VICE_PRESIDENT",
  "GENERAL_SECRETARY",
  "REGIONAL_REP",
  "CLUB_MANAGER",
];

const ROLE_CAPABILITIES: Record<Role, Capability[]> = {
  SUPER_ADMIN: [
    "CLUB_MANAGE",
    "CLUB_SIGNUP_REVIEW",
    "ATHLETE_MANAGE_ALL",
    "ATHLETE_EDIT_DIRECT",
    "ATHLETE_EDIT_REQUEST",
    "ATHLETE_EDIT_REVIEW",
    "ATHLETE_DELETE",
    "PARTNERSHIP_MANAGE_ALL",
    "TRANSFER_REQUEST",
    "TRANSFER_REVIEW",
    "COMPETITION_VIEW",
    "COMPETITION_RESULT_MANAGE",
    "NEWS_MANAGE",
    "CALENDAR_MANAGE",
    "DOCUMENT_MANAGE",
    "SEMINAR_MANAGE",
    "ECARD_REVIEW",
    "MAIL_ACCESS",
    "USER_MANAGE",
    "SETTINGS_ACCESS",
    "ATHLETE_APPROVE",
    "PAGES_MANAGE",
    "PUSH_SEND",
    "SMS_SEND",
    "SYSTEM_TOOLS",
  ],
  PRESIDENT: [
    "CLUB_MANAGE",
    "CLUB_SIGNUP_REVIEW",
    "ATHLETE_MANAGE_ALL",
    "ATHLETE_EDIT_DIRECT",
    "ATHLETE_EDIT_REQUEST",
    "ATHLETE_EDIT_REVIEW",
    "ATHLETE_DELETE",
    "PARTNERSHIP_MANAGE_ALL",
    "TRANSFER_REQUEST",
    "TRANSFER_REVIEW",
    "COMPETITION_VIEW",
    "COMPETITION_RESULT_MANAGE",
    "NEWS_MANAGE",
    "CALENDAR_MANAGE",
    "DOCUMENT_MANAGE",
    "SEMINAR_MANAGE",
    "ECARD_REVIEW",
    "MAIL_ACCESS",
    "USER_MANAGE",
    "SETTINGS_ACCESS",
    "ATHLETE_APPROVE",
    "PAGES_MANAGE",
    "PUSH_SEND",
    "SMS_SEND",
    "SYSTEM_TOOLS",
  ],
  // Same rights as the admin (federation decision).
  VICE_PRESIDENT: [],
  GENERAL_SECRETARY: [
    "CLUB_MANAGE",
    "CLUB_SIGNUP_REVIEW",
    "ATHLETE_MANAGE_ALL",
    "ATHLETE_EDIT_DIRECT",
    "ATHLETE_EDIT_REQUEST",
    "ATHLETE_EDIT_REVIEW",
    "TRANSFER_REQUEST",
    "TRANSFER_REVIEW",
    "COMPETITION_VIEW",
    "COMPETITION_RESULT_MANAGE",
    "NEWS_MANAGE",
    "CALENDAR_MANAGE",
    "DOCUMENT_MANAGE",
    "SEMINAR_MANAGE",
    "MAIL_ACCESS",
    "SETTINGS_ACCESS",
    "PUSH_SEND",
    "SMS_SEND",
  ],
  REGIONAL_REP: ["SETTINGS_ACCESS"],
  CLUB_MANAGER: [
    "ATHLETE_MANAGE_OWN_CLUB",
    "ATHLETE_EDIT_REQUEST_OWN_CLUB",
    "PARTNERSHIP_MANAGE_OWN_CLUB",
    "TRANSFER_REQUEST",
    "TRANSFER_REVIEW",
    "SETTINGS_ACCESS",
  ],
  SEMINAR_ORGANIZER: ["SEMINAR_ORGANIZE"],
  ATHLETE: [],
};

ROLE_CAPABILITIES.VICE_PRESIDENT = [...ROLE_CAPABILITIES.SUPER_ADMIN];

export function rolesWithCapability(cap: Capability): Role[] {
  return (Object.keys(ROLE_CAPABILITIES) as Role[]).filter((r) =>
    ROLE_CAPABILITIES[r].includes(cap),
  );
}

// Roles whose capabilities the main admin can set per person (Users → account → permissions).
export const EDITABLE_ROLES: Role[] = ["PRESIDENT", "VICE_PRESIDENT", "GENERAL_SECRETARY"];

// What the permissions editor offers, grouped (club-manager / organizer-only capabilities are not assignable).
export const CAPABILITY_GROUPS: { label: string; caps: { cap: Capability; label: string }[] }[] = [
  { label: "განსახილველი", caps: [
    { cap: "ECARD_REVIEW", label: "E-Card განაცხადების განხილვა" },
    { cap: "ATHLETE_APPROVE", label: "სტუდიის ათლეტის დამტკიცება" },
    { cap: "CLUB_SIGNUP_REVIEW", label: "სტუდიის რეგისტრაციის განხილვა" },
    { cap: "ATHLETE_EDIT_REVIEW", label: "მონაცემების ცვლილების განხილვა" },
    { cap: "TRANSFER_REVIEW", label: "ტრანსფერების განხილვა" },
  ] },
  { label: "რეესტრი", caps: [
    { cap: "ATHLETE_MANAGE_ALL", label: "ათლეტები: ნახვა და რეგისტრაცია" },
    { cap: "ATHLETE_EDIT_DIRECT", label: "ათლეტის პირდაპირი რედაქტირება" },
    { cap: "ATHLETE_EDIT_REQUEST", label: "ათლეტის მონაცემების ცვლილების მოთხოვნა" },
    { cap: "ATHLETE_DELETE", label: "ათლეტის წაშლა" },
    { cap: "PARTNERSHIP_MANAGE_ALL", label: "წყვილების შექმნა / დაშლა" },
    { cap: "CLUB_MANAGE", label: "კლუბების მართვა" },
    { cap: "TRANSFER_REQUEST", label: "ტრანსფერის მოთხოვნა" },
  ] },
  { label: "ღონისძიებები", caps: [
    { cap: "COMPETITION_VIEW", label: "შეჯიბრებების ნახვა" },
    { cap: "COMPETITION_RESULT_MANAGE", label: "შეჯიბრებების მართვა და შედეგები" },
    { cap: "SEMINAR_MANAGE", label: "სემინარების მართვა" },
    { cap: "CALENDAR_MANAGE", label: "კალენდარი" },
  ] },
  { label: "საიტი", caps: [
    { cap: "NEWS_MANAGE", label: "სიახლეები" },
    { cap: "DOCUMENT_MANAGE", label: "დოკუმენტები" },
    { cap: "PAGES_MANAGE", label: "გვერდები (ტრანსლაცია, წესები)" },
    { cap: "PUSH_SEND", label: "აპის შეტყობინებები" },
    { cap: "SMS_SEND", label: "SMS მენეჯერი" },
  ] },
  { label: "სისტემა", caps: [
    { cap: "USER_MANAGE", label: "მომხმარებლების მართვა" },
    { cap: "SYSTEM_TOOLS", label: "სისტემის ხელსაწყოები (ქულების გადათვლა, შემოწმება)" },
  ] },
];
export const ASSIGNABLE: Capability[] = CAPABILITY_GROUPS.flatMap((g) => g.caps.map((c) => c.cap));

export function roleDefaults(role: Role): Capability[] {
  return ROLE_CAPABILITIES[role] ?? [];
}

type PermUser = { role: Role; permissions?: string[] | null; permissionsCustom?: boolean | null };

// Effective capabilities: the main admin has everything; editable roles may carry a
// personal list; everyone else follows the role matrix above.
export function effectiveCaps(user: PermUser): Capability[] {
  if (user.role === "SUPER_ADMIN") return [...ASSIGNABLE, ...ROLE_CAPABILITIES.SUPER_ADMIN];
  if (EDITABLE_ROLES.includes(user.role) && user.permissionsCustom) {
    return (user.permissions ?? []).filter((c): c is Capability => (ASSIGNABLE as string[]).includes(c));
  }
  return ROLE_CAPABILITIES[user.role] ?? [];
}

export function can(user: PermUser | null | undefined, cap: Capability): boolean {
  if (!user) return false;
  if (user.role === "SUPER_ADMIN") return true;
  return effectiveCaps(user).includes(cap);
}

// გვერდის/action-ის დასაწყისში: თუ არ აქვს კაპაბილითი — /portal-ზე გადაისვრება.
export async function requireCapability(cap: Capability) {
  const session = await auth();
  const user = session?.user as
    | { id: string; role: Role; clubId: string | null; athleteId?: string | null; name?: string | null; email?: string | null }
    | undefined;
  if (!user) redirect("/login");
  const { db } = await import("@/lib/db");
  const row = await db.user.findUnique({ where: { id: user.id }, select: { permissions: true, permissionsCustom: true } });
  const full = { ...user, permissions: row?.permissions ?? [], permissionsCustom: row?.permissionsCustom ?? false };
  if (user.role === "SEMINAR_ORGANIZER" && cap !== "SEMINAR_ORGANIZE") redirect("/portal/seminars");
  if (!can(full, cap)) redirect("/portal");
  return full;
}

export { ALL_STAFF };
