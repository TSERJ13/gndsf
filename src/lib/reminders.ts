// Federation reminders (not decisions): next event, category changes, gaps in the registry.
// Shown on /portal/reminders; the home page only shows their count.
import { db } from "./db";
import { upcomingTransitions } from "./transitions";
import type { TFn } from "./i18n/shared";

export type Reminder = { n: string | number; text: string; href: string; tone: "info" | "warn" };

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    return fallback;
  }
}

export async function loadReminders(t: TFn): Promise<Reminder[]> {
  const out: Reminder[] = [];
  const now = new Date();
  const [nextComp, transitions, noDocs, noPhotoAll, noManager] = await Promise.all([
    safe(db.competition.findFirst({ where: { startDate: { gte: new Date(now.toDateString()) } }, orderBy: { startDate: "asc" }, select: { id: true, name: true, nameEn: true, startDate: true } }), null),
    safe(upcomingTransitions(null), []),
    safe(db.athlete.count({ where: { isActive: true, status: "APPROVED", documents: { none: {} } } }), 0),
    safe(db.athlete.count({ where: { isActive: true, status: "APPROVED", photoUrl: null } }), 0),
    safe(db.club.count({ where: { isActive: true, managers: { none: {} } } }), 0),
  ]);
  if (nextComp) {
    const days = Math.round((new Date(nextComp.startDate.toDateString()).getTime() - new Date(now.toDateString()).getTime()) / 86400000);
    if (days <= 30)
      out.push({
        n: days === 0 ? t("დღეს") : days === 1 ? t("ხვალ") : `${days} ${t("დღე")}`,
        text: (t.lang === "en" && nextComp.nameEn) || nextComp.name,
        href: `/portal/competitions/${nextComp.id}`,
        tone: "info",
      });
  }
  if (transitions.length > 0) out.push({ n: transitions.length, text: t("ათლეტი 1 იანვრიდან ახალ კატეგორიაში გადადის"), href: "/portal/workspace/transitions", tone: "info" });
  if (noDocs > 0) out.push({ n: noDocs, text: t("ათლეტს დოკუმენტი არ აქვს ატვირთული"), href: "/portal/athletes?docs=none", tone: "warn" });
  if (noPhotoAll > 0) out.push({ n: noPhotoAll, text: t("ათლეტს ფოტო არ აქვს"), href: "/portal/athletes", tone: "warn" });
  if (noManager > 0) out.push({ n: noManager, text: t("სტუდიას მენეჯერი არ ჰყავს"), href: "/portal/clubs", tone: "warn" });
  return out;
}
