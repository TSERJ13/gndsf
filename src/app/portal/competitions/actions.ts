"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole, RESULT_ADMINS } from "@/lib/rbac";
import { TYPE_COEFFICIENTS } from "@/lib/points";
import { rescoreAll } from "@/lib/results";
import type { CompetitionType } from "@prisma/client";

export async function createCompetition(formData: FormData) {
  const user = await requireRole(RESULT_ADMINS);
  const name = String(formData.get("name") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const type = String(formData.get("type") ?? "NATIONAL") as CompetitionType;
  const startDate = String(formData.get("startDate") ?? "");
  if (!name || !city || !startDate) redirect("/portal/competitions?error=fields");

  const comp = await db.competition.create({
    data: {
      name,
      city,
      type,
      startDate: new Date(startDate),
      pointsCoefficient: TYPE_COEFFICIENTS[type] ?? 1.0,
    },
  });
  await db.auditLog.create({
    data: {
      userId: user.id,
      action: "COMPETITION_CREATE",
      entity: "Competition",
      entityId: comp.id,
      detail: name,
    },
  });
  revalidatePath("/portal/competitions");
  redirect(`/portal/competitions/${comp.id}`);
}

export async function rescoreAllAction() {
  const user = await requireRole(["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT"]);
  const { events, results } = await rescoreAll(user.id);
  revalidatePath("/rankings");
  redirect(`/portal/competitions?rescored=${events}-${results}`);
}
