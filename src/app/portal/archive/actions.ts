"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCap } from "@/lib/rbac";
import { purgeAthlete, restoreAthlete } from "@/lib/archive";

function back(fd: FormData, extra: string) {
  const tab = String(fd.get("tab") ?? "");
  const q = String(fd.get("q") ?? "");
  const p = new URLSearchParams();
  if (tab) p.set("tab", tab);
  if (q) p.set("q", q);
  return `/portal/archive?${p.toString()}${p.toString() ? "&" : ""}${extra}`;
}

// Restore from the archive, or place a "no studio" athlete into a studio.
export async function restoreAthleteAction(fd: FormData) {
  const user = await requireCap("ATHLETE_MANAGE_ALL");
  const id = String(fd.get("id"));
  const clubId = String(fd.get("clubId") ?? "") || null;
  await restoreAthlete(id, clubId, user.id);
  revalidatePath("/portal/archive");
  revalidatePath("/portal/athletes");
  redirect(back(fd, "ok=restored"));
}

export async function purgeAthleteAction(fd: FormData) {
  const user = await requireCap("ATHLETE_DELETE");
  if (user.role !== "SUPER_ADMIN") redirect(back(fd, "error=role"));
  const ok = await purgeAthlete(String(fd.get("id")), user.id);
  revalidatePath("/portal/archive");
  redirect(back(fd, ok ? "ok=purged" : "error=history"));
}
