"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole, RESULT_ADMINS } from "@/lib/rbac";

const back = (id: string, q = "") => `/portal/competitions/${id}/entries${q}`;
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export async function togglePaid(formData: FormData) {
  await requireRole(RESULT_ADMINS);
  const r = await db.compRegistration.findUniqueOrThrow({ where: { id: str(formData.get("regId")) } });
  await db.compRegistration.update({ where: { id: r.id }, data: { paid: !r.paid } });
  revalidatePath(back(r.competitionId));
  redirect(back(r.competitionId, `${str(formData.get("q"))}#r-${r.id}`));
}

// Mark every entry of one club (or one guest studio) paid / unpaid.
export async function setClubPaid(formData: FormData) {
  await requireRole(RESULT_ADMINS);
  const competitionId = str(formData.get("competitionId"));
  const clubId = str(formData.get("clubId"));
  const guestClub = str(formData.get("guestClub"));
  const paid = formData.get("paid") === "1";
  await db.compRegistration.updateMany({
    where: clubId ? { competitionId, clubId } : { competitionId, clubId: null, guestClub: guestClub || null },
    data: { paid },
  });
  revalidatePath(back(competitionId));
  redirect(back(competitionId, "?ok=1"));
}

export async function adminDeleteEntry(formData: FormData) {
  await requireRole(RESULT_ADMINS);
  const r = await db.compRegistration.delete({ where: { id: str(formData.get("regId")) }, select: { competitionId: true } });
  revalidatePath(back(r.competitionId));
  redirect(back(r.competitionId, `${str(formData.get("q"))}`));
}

export async function addGuestEntry(formData: FormData) {
  const user = await requireRole(RESULT_ADMINS);
  const competitionId = str(formData.get("competitionId"));
  const categoryId = str(formData.get("categoryId"));
  const guestName = str(formData.get("guestName"));
  if (!categoryId || !guestName) redirect(back(competitionId, "?error=guest"));
  const cat = await db.compCategory.findFirstOrThrow({ where: { id: categoryId, competitionId } });
  const fee = str(formData.get("fee"));
  const by = Number(str(formData.get("guestBirthYear")));
  await db.compRegistration.create({
    data: {
      competitionId,
      categoryId,
      guestName,
      guestClub: str(formData.get("guestClub")) || null,
      guestBirthYear: Number.isFinite(by) && by > 1900 ? by : null,
      fee: fee ? Math.round(Number(fee)) : cat.fee,
      registeredById: user.id,
    },
  });
  revalidatePath(back(competitionId));
  redirect(back(competitionId, "?ok=guest"));
}

// Give every participant (athlete / couple / guest) one start number for the
// whole tournament, ordered by club then name. Re-running renumbers.
export async function assignStartNumbers(formData: FormData) {
  await requireRole(RESULT_ADMINS);
  const competitionId = str(formData.get("competitionId"));
  const regs = await db.compRegistration.findMany({
    where: { competitionId },
    include: { athlete: true, partner: true, club: true },
  });
  const keyOf = (r: (typeof regs)[number]) => (r.athleteId ? `${r.athleteId}|${r.partnerId ?? ""}|${r.proName ?? ""}` : `g:${r.guestName}|${r.guestClub ?? ""}`);
  const label = (r: (typeof regs)[number]) => `${r.club?.name ?? r.guestClub ?? "~"}|${r.athlete ? `${r.athlete.lastName} ${r.athlete.firstName}` : r.guestName}`;
  const keys = [...new Map(regs.map((r) => [keyOf(r), label(r)])).entries()].sort((a, b) => a[1].localeCompare(b[1], "ka"));
  const num = new Map(keys.map(([k], i) => [k, i + 1]));
  await db.$transaction(regs.map((r) => db.compRegistration.update({ where: { id: r.id }, data: { startNumber: num.get(keyOf(r)) } })));
  revalidatePath(back(competitionId));
  redirect(back(competitionId, "?ok=numbers"));
}
