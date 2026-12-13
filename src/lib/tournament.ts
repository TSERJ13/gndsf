import type { CategoryFormat } from "@prisma/client";

// WDSF age = competition year − birth year (the birthday itself does not matter).
export const wdsfAge = (birthYear: number, compYear: number) => compYear - birthYear;

export function birthYears(minAge: number | null, maxAge: number | null, year: number) {
  return { from: maxAge != null ? year - maxAge : null, to: minAge != null ? year - minAge : null };
}

export function yearsLabel(minAge: number | null, maxAge: number | null, year: number) {
  const { from, to } = birthYears(minAge, maxAge, year);
  if (from != null && to != null) return from === to ? `${from}` : `${from}–${to}`;
  if (to != null) return `${to} და უფროსი`;
  if (from != null) return `${from} და უმცროსი`;
  return "ნებისმიერი ასაკი";
}

// Birth years typed by an admin ("2015", "2020") → ages for that competition year.
export function agesFromYears(fromYear: number | null, toYear: number | null, year: number) {
  return { minAge: toYear != null ? year - toYear : null, maxAge: fromYear != null ? year - fromYear : null };
}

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
