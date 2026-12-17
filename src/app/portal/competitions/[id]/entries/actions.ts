"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireCompAccess } from "@/lib/compAccess";
import { clubName as clubDisplay } from "@/lib/clubName";

const back = (id: string, q = "") => `/portal/competitions/${id}/entries${q}`;
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

export async function addPayment(formData: FormData) {
  const competitionId = str(formData.get("competitionId"));
  const { user } = await requireCompAccess(competitionId);
  const amount = Math.round(Number(str(formData.get("amount"))));
  if (!Number.isFinite(amount) || amount <= 0) redirect(back(competitionId, "?error=amount"));
  await db.compPayment.create({
    data: {
      competitionId,
      clubId: str(formData.get("clubId")) || null,
      guestClub: str(formData.get("guestClub")) || null,
      amount,
      method: str(formData.get("method")) === "TRANSFER" ? "TRANSFER" : "CASH",
      note: str(formData.get("note")) || null,
      createdById: user.id,
    },
  });
  revalidatePath(back(competitionId));
  redirect(back(competitionId, "?ok=pay"));
}

export async function deletePayment(formData: FormData) {
  const payId = str(formData.get("payId"));
  const p = await db.compPayment.findUniqueOrThrow({ where: { id: payId }, select: { competitionId: true } });
  await requireCompAccess(p.competitionId);
  await db.compPayment.delete({ where: { id: payId } });
  revalidatePath(back(p.competitionId));
  redirect(back(p.competitionId, "?ok=1"));
}

export async function adminDeleteEntry(formData: FormData) {
  const regId = str(formData.get("regId"));
  const r = await db.compRegistration.findUniqueOrThrow({ where: { id: regId }, select: { competitionId: true } });
  await requireCompAccess(r.competitionId);
  await db.compRegistration.delete({ where: { id: regId } });
  revalidatePath(back(r.competitionId));
  redirect(back(r.competitionId, `${str(formData.get("q"))}`));
}

export async function addGuestEntry(formData: FormData) {
  const competitionId = str(formData.get("competitionId"));
  const { user } = await requireCompAccess(competitionId);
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
  const competitionId = str(formData.get("competitionId"));
  await requireCompAccess(competitionId);
  const regs = await db.compRegistration.findMany({
    where: { competitionId },
    include: { athlete: true, partner: true, club: true },
  });
  const keyOf = (r: (typeof regs)[number]) => (r.athleteId ? `${r.athleteId}|${r.partnerId ?? ""}|${r.proName ?? ""}` : `g:${r.guestName}|${r.guestClub ?? ""}`);
  const label = (r: (typeof regs)[number]) => `${clubDisplay(r.club) ?? r.guestClub ?? "~"}|${r.athlete ? `${r.athlete.lastName} ${r.athlete.firstName}` : r.guestName}`;
  const keys = [...new Map(regs.map((r) => [keyOf(r), label(r)])).entries()].sort((a, b) => a[1].localeCompare(b[1], "ka"));
  const num = new Map(keys.map(([k], i) => [k, i + 1]));
  await db.$transaction(regs.map((r) => db.compRegistration.update({ where: { id: r.id }, data: { startNumber: num.get(keyOf(r)) } })));
  revalidatePath(back(competitionId));
  redirect(back(competitionId, "?ok=numbers"));
}
