// The name a club chose to be shown under (Georgian or English).
export function clubName(c: { name: string; nameEn?: string | null; nameLang?: string | null } | null | undefined): string {
  if (!c) return "";
  return c.nameLang === "en" && c.nameEn ? c.nameEn : c.name;
}
