import type { CategoryFormat } from "@prisma/client";

// WDSF age = competition year − birth year (the birthday itself does not matter).
export const wdsfAge = (birthYear: number, compYear: number) => compYear - birthYear;

export function birthYears(minAge: number | null, maxAge: number | null, year: number) {
  return { from: maxAge != null ? year - maxAge : null, to: minAge != null ? year - minAge : null };
}

export function yearsLabel(minAge: number | null, maxAge: number | null, year: number, lang: "ka" | "en" = "ka") {
  const { from, to } = birthYears(minAge, maxAge, year);
  if (from != null && to != null) return from === to ? `${from}` : `${from}–${to}`;
  if (to != null) return lang === "en" ? `${to} and older` : `${to} და უფროსი`;
  if (from != null) return lang === "en" ? `${from} and younger` : `${from} და უმცროსი`;
  return lang === "en" ? "any age" : "ნებისმიერი ასაკი";
}

// Birth years typed by an admin ("2015", "2020") → ages for that competition year.
export function agesFromYears(fromYear: number | null, toYear: number | null, year: number) {
  return { minAge: toYear != null ? year - toYear : null, maxAge: fromYear != null ? year - fromYear : null };
}

export function genderOk(gender: string | null | undefined, cat: { gender?: string | null }) {
  return !cat.gender || cat.gender === gender;
}

export const GENDER_LABEL: Record<string, string> = { FEMALE: "გოგონები", MALE: "ბიჭები" };

export function eligible(birthYear: number, cat: { minAge: number | null; maxAge: number | null }, year: number) {
  const age = wdsfAge(birthYear, year);
  return (cat.minAge == null || age >= cat.minAge) && (cat.maxAge == null || age <= cat.maxAge);
}

export const FORMAT_LABEL: Record<CategoryFormat, string> = {
  SOLO: "სოლო",
  COUPLE: "წყვილი",
  DUO: "დუეტი",
  PROAM: "Pro-Am",
};

export const competitionDays = (start: Date, end: Date | null) => {
  const days: Date[] = [];
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const last = end ? new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate())) : d;
  for (let i = 0; d <= last && i < 14; i++) { days.push(new Date(d)); d.setUTCDate(d.getUTCDate() + 1); }
  return days;
};

export function registrationIsOpen(c: { registrationOpen: boolean; registrationDeadline: Date | null }, now = new Date()) {
  return c.registrationOpen && (!c.registrationDeadline || now < c.registrationDeadline);
}

export const currencySign = (c: string) => (c === "EUR" ? "€" : c === "USD" ? "$" : "₾");

type P = { firstName: string; lastName: string } | null | undefined;
const nm = (a: P) => (a ? `${a.firstName} ${a.lastName}` : "");
export function entryName(r: { athlete?: P; partner?: P; proName?: string | null; guestName?: string | null }) {
  if (r.guestName) return r.guestName;
  const parts = [nm(r.athlete), nm(r.partner), r.proName ?? ""].filter(Boolean);
  return parts.join(" - ");
}

// Age sections for browsing a tournament's categories. Qualification
// (Basic) groups are entry-level warm-ups, not real competitions, so they
// are left out of these sections (they stay in the full list).
export const AGE_BUCKETS = [
  { key: "juvenile", label: "იუვენალები", en: "Juveniles" },
  { key: "junior", label: "იუნიორები", en: "Juniors" },
  { key: "youth", label: "ახალგაზრდები (Youth)", en: "Youth" },
  { key: "rising", label: "Rising Stars", en: "Rising Stars" },
  { key: "adult", label: "ზრდასრულები (Adults)", en: "Adults" },
  { key: "proam", label: "Pro-Am", en: "Pro-Am" },
  { key: "stage", label: "Stage Dance", en: "Stage Dance" },
] as const;
export type AgeBucket = (typeof AGE_BUCKETS)[number]["key"];

export function ageBucket(c: { group: string; name: string }): AgeBucket | null {
  if (/\(basic\)/i.test(c.group)) return null;
  if (/pro-?am/i.test(c.group)) return "proam";
  if (/stage/i.test(c.group)) return "stage";
  if (/rising/i.test(c.name)) return "rising";
  if (/juvenile/i.test(c.name)) return "juvenile";
  if (/junior/i.test(c.name)) return "junior";
  if (/youth/i.test(c.name)) return "youth";
  if (/adult/i.test(c.name)) return "adult";
  if (/adult/i.test(c.group)) return "adult";
  return null;
}

// Fee the club has collected for one registration. A couple's fee is split
// in half: each partner brings their own share.
export function collectedOf(r: { fee: number | null; paid: boolean; partnerPaid?: boolean; partnerId: string | null }) {
  const fee = r.fee ?? 0;
  if (!r.partnerId) return r.paid ? fee : 0;
  return (r.paid ? fee / 2 : 0) + (r.partnerPaid ? fee / 2 : 0);
}
