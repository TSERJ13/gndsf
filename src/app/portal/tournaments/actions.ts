"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { eligible, genderOk, registrationIsOpen } from "@/lib/tournament";

const back = (id: string, q = "") => `/portal/tournaments/${id}${q}`;

async function clubManager() {
  const user = await requireUser();
  if (user.role !== "CLUB_MANAGER" || !user.clubId) redirect("/portal");
  return { user, clubId: user.clubId };
}

// Athletes currently in this club (approved, active).
async function clubAthleteIds(clubId: string) {
  const m = await db.clubMembership.findMany({
    where: { clubId, endDate: null, athlete: { isActive: true, status: "APPROVED" } },
    select: { athleteId: true },
  });
  return new Set(m.map((x) => x.athleteId));
}

export async function registerEntries(formData: FormData) {
  const { user, clubId } = await clubManager();
  const competitionId = String(formData.get("competitionId"));
  const who = String(formData.get("who") ?? ""); // "A:<athleteId>" | "P:<partnershipId>"
  const catIds = formData.getAll("cat").map(String);
  const proName = String(formData.get("proName") ?? "").trim();
  const duoPartnerId = String(formData.get("duoPartner") ?? "");
  const q = `?who=${encodeURIComponent(who)}`;

  const comp = await db.competition.findUniqueOrThrow({
    where: { id: competitionId },
    select: { registrationOpen: true, registrationDeadline: true, startDate: true },
  });
  if (!registrationIsOpen(comp)) redirect(back(competitionId, `${q}&error=closed`));
  if (!catIds.length) redirect(back(competitionId, `${q}&error=pick`));
  const year = comp.startDate.getUTCFullYear();
  const mine = await clubAthleteIds(clubId);

  let athleteId: string;
  let partnerId: string | null = null;
  let olderBirthYear: number;
  let isCouple = false;
  let soloGender: string | null = null;
  const [kind, id] = who.split(":");
  if (kind === "P") {
    const p = await db.partnership.findUnique({ where: { id }, include: { leader: true, follower: true } });
    if (!p || p.endDate || (p.clubId !== clubId && p.secondClubId !== clubId)) redirect(back(competitionId, "?error=who"));
    athleteId = p.leaderId;
    partnerId = p.followerId;
    // WDSF: the older partner decides the couple's age group
    olderBirthYear = Math.min(p.leader.birthDate.getUTCFullYear(), p.follower.birthDate.getUTCFullYear());
    isCouple = true;
  } else {
    if (!mine.has(id)) redirect(back(competitionId, "?error=who"));
    const a = await db.athlete.findUniqueOrThrow({ where: { id }, select: { birthDate: true, gender: true } });
    // boys dance in couples only
    if (a.gender !== "FEMALE") redirect(back(competitionId, "?error=who"));
    soloGender = a.gender;
    athleteId = id;
    olderBirthYear = a.birthDate.getUTCFullYear();
  }

  const cats = await db.compCategory.findMany({ where: { id: { in: catIds }, competitionId } });
  const rows = [];
  for (const c of cats) {
    if (isCouple !== (c.format === "COUPLE")) continue;
    let pId = partnerId;
    let pro: string | null = null;
    let older = olderBirthYear;
    if (c.format === "PROAM") {
      if (!proName) redirect(back(competitionId, `${q}&error=pro`));
      pro = proName;
    }
    if (c.format === "DUO") {
      if (!mine.has(duoPartnerId) || duoPartnerId === athleteId) redirect(back(competitionId, `${q}&error=duo`));
      const d = await db.athlete.findUniqueOrThrow({ where: { id: duoPartnerId }, select: { birthDate: true } });
      pId = duoPartnerId;
      older = Math.min(older, d.birthDate.getUTCFullYear());
    }
    if (!eligible(older, c, year)) continue;
    if (c.format === "SOLO" && !genderOk(soloGender, c)) continue;
    // The category fee is per dancer: a couple or duo pays it twice.
    rows.push({ competitionId, categoryId: c.id, clubId, athleteId, partnerId: pId, proName: pro, fee: c.fee != null && pId ? c.fee * 2 : c.fee, registeredById: user.id });
  }
  if (!rows.length) redirect(back(competitionId, `${q}&error=age`));
  await db.compRegistration.createMany({ data: rows, skipDuplicates: true });
  revalidatePath(back(competitionId));
  redirect(back(competitionId, `${q}&ok=${rows.length}`));
}

export async function removeEntry(formData: FormData) {
  const { clubId } = await clubManager();
  const regId = String(formData.get("regId"));
  const r = await db.compRegistration.findUnique({
    where: { id: regId },
    include: { competition: { select: { registrationOpen: true, registrationDeadline: true } } },
  });
  if (!r || r.clubId !== clubId) redirect("/portal/tournaments");
  if (!registrationIsOpen(r.competition)) redirect(back(r.competitionId, "?error=locked"));
  await db.compRegistration.delete({ where: { id: regId } });
  revalidatePath(back(r.competitionId));
  redirect(back(r.competitionId, "?ok=removed"));
}

// Club marks that an athlete / couple brought the fee (all their entries at once).
export async function toggleCollected(formData: FormData) {
  const { clubId } = await clubManager();
  const competitionId = String(formData.get("competitionId"));
  const athleteId = String(formData.get("athleteId"));
  const partnerId = String(formData.get("partnerId") ?? "") || null;
  const paid = formData.get("paid") === "1";
  // side=partner: the partner's half of a couple fee; otherwise the athlete's.
  const data = formData.get("side") === "partner" ? { partnerPaid: paid, partnerPaidAt: paid ? new Date() : null } : { paid, paidAt: paid ? new Date() : null };
  await db.compRegistration.updateMany({ where: { competitionId, clubId, athleteId, partnerId }, data });
  revalidatePath(back(competitionId));
  revalidatePath("/portal");
  redirect(back(competitionId, "?tab=money"));
}

// Same as toggleCollected, for the in-place switch: no redirect, the page
// data refreshes without reloading.
export async function setCollected(competitionId: string, athleteId: string, partnerId: string | null, side: "athlete" | "partner", paid: boolean) {
  const { clubId } = await clubManager();
  const data = side === "partner" ? { partnerPaid: paid, partnerPaidAt: paid ? new Date() : null } : { paid, paidAt: paid ? new Date() : null };
  await db.compRegistration.updateMany({ where: { competitionId, clubId, athleteId, partnerId: partnerId || null }, data });
  revalidatePath(back(competitionId));
  revalidatePath("/portal");
}
