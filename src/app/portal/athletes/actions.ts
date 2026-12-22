"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, can } from "@/lib/rbac";
import type { Gender } from "@prisma/client";
import { isMinor, approveAthlete, returnAthlete, inviteAthlete } from "@/lib/athleteRegistration";
import { federationNewApplication } from "@/lib/notify";
import { uploadPhoto } from "@/lib/image";
import { forgetCodes, isConfirmed, normalizeTarget } from "@/lib/contactCodes";
import { clubName as clubDisplay } from "@/lib/clubName";
import { findExistingAthlete } from "@/lib/archive";
import { pushAthletePass } from "@/lib/applePass";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string) => text(fd, k) || null;

async function savePhoto(file: FormDataEntryValue | null, gid: string): Promise<string | null> {
  try {
    return await uploadPhoto(file, `athletes/${gid}`);
  } catch (e) {
    console.error("athlete photo upload failed:", e);
    return null;
  }
}

export type CreateAthleteError = "club" | "fields" | "contact" | "verify" | "exists" | "failed";

// Clubs register athletes into their own club; the athlete starts as
// PENDING until the federation (president or admin) approves. Federation
// staff who can approve register athletes as already approved.
// The contact person (the athlete from 18, else the parent) must have confirmed
// both the phone and the e-mail with a code on the form.
// Returns an error to show on the form, or redirects to the new athlete's page.
export type ExistingWhere = "archived" | "nostudio" | "club";
export async function createAthlete(formData: FormData): Promise<{ error: CreateAthleteError; gid?: string; where?: ExistingWhere; id?: string }> {
  const user = await requireUser();

  const canAny = can(user, "ATHLETE_MANAGE_ALL");
  const canOwnClub = can(user, "ATHLETE_MANAGE_OWN_CLUB");
  if (!canAny && !canOwnClub) redirect("/portal");
  const autoApprove = can(user, "ATHLETE_APPROVE");

  // A club manager's submitted clubId is ignored: always their own club.
  const clubId = canAny ? text(formData, "clubId") : user.clubId ?? "";
  if (!clubId) return { error: "club" };

  const firstName = text(formData, "firstName");
  const lastName = text(formData, "lastName");
  const birthDateRaw = text(formData, "birthDate");
  const gender = text(formData, "gender") as Gender;
  // personal number (Georgians) or passport number (foreigners): no spaces, capital letters
  const personalNumber = text(formData, "personalNumber").replace(/\s+/g, "").toUpperCase();
  if (!firstName || !lastName || !birthDateRaw || !["MALE", "FEMALE"].includes(gender) || !personalNumber) {
    return { error: "fields" };
  }
  const birthDate = new Date(birthDateRaw);
  if (Number.isNaN(+birthDate) || birthDate > new Date()) return { error: "fields" };
  const citizenship = text(formData, "citizenship").toUpperCase();
  if (!/^[A-Z]{2}$/.test(citizenship)) return { error: "fields" };
  // Georgians: 11-digit personal ID. Foreigners: ID or passport number.
  if (citizenship === "GE" && !/^\d{11}$/.test(personalNumber)) return { error: "fields" };

  // One person = one record: same personal number, or same name + surname + birth date.
  const existing = await findExistingAthlete(personalNumber, firstName, lastName, birthDate);
  if (existing) {
    const where: ExistingWhere = !existing.isActive ? "archived" : existing.clubMemberships.length ? "club" : "nostudio";
    return { error: "exists", gid: existing.gid, where, id: canAny ? existing.id : undefined };
  }

  const minor = isMinor(birthDate);
  // The contact person: the parent for minors, else the athlete.
  const parentName = opt(formData, "parentName");
  const emailKey = minor ? "parentEmail" : "email";
  const phoneKey = minor ? "parentPhone" : "phone";
  const email = normalizeTarget("email", text(formData, emailKey));
  const phone = normalizeTarget("phone", text(formData, phoneKey));
  if (minor && !parentName) return { error: "contact" };
  if (!email || !phone) return { error: "contact" };
  const [emailOk, phoneOk] = await Promise.all([
    isConfirmed(text(formData, "emailId"), "email", email),
    isConfirmed(text(formData, "phoneId"), "phone", phone),
  ]);
  if (!emailOk || !phoneOk) return { error: "verify" };


  const last = await db.athlete.findFirst({ orderBy: { gid: "desc" }, select: { gid: true } });
  const nextNum = (parseInt(last?.gid.replace(/\D/g, "") ?? "1000", 10) || 1000) + 1;
  const gid = `GID-${nextNum}`;
  const photoUrl = await savePhoto(formData.get("photo"), gid);

  const athlete = await db.athlete.create({
    data: {
      gid,
      firstName,
      lastName,
      firstNameEn: opt(formData, "firstNameEn"),
      lastNameEn: opt(formData, "lastNameEn"),
      birthDate,
      gender,
      personalNumber,
      citizenship,
      photoUrl,
      ...(minor
        ? { parentName, parentEmail: email, parentPhone: `+${phone}` }
        : { email, phone: `+${phone}` }),
      status: autoApprove ? "APPROVED" : "PENDING",
      submittedById: user.id,
      ...(autoApprove ? { reviewedById: user.id, reviewedAt: new Date() } : {}),
      clubMemberships: { create: { clubId, startDate: new Date() } },
    },
    include: { clubMemberships: { include: { club: true } } },
  });

  await db.auditLog.create({
    data: {
      userId: user.id,
      action: "ATHLETE_CREATE",
      entity: "Athlete",
      entityId: athlete.id,
      detail: `${firstName} ${lastName} (${gid})${autoApprove ? "" : " — განხილვაზე"}`,
    },
  });

  if (autoApprove) {
    await inviteAthlete(athlete.id);
  } else {
    await federationNewApplication(
      "athlete",
      `${firstName} ${lastName}`,
      `ათლეტი: ${firstName} ${lastName} (${gid})\nკლუბი: ${clubDisplay(athlete.clubMemberships[0]?.club) ?? "—"}\nდაბადების თარიღი: ${birthDateRaw}`,
    );
  }

  await forgetCodes({ email, phone });
  revalidatePath("/portal/athletes");
  // Next step for the club: upload the ID document on the athlete's page.
  redirect(`/portal/athletes/${athlete.id}?created=${autoApprove ? "approved" : "pending"}`);
}

// Club edits an athlete that is still pending or was returned, and sends
// it (back) to the federation.
export async function updatePendingAthlete(formData: FormData) {
  const user = await requireUser();
  const id = text(formData, "id");
  const athlete = await db.athlete.findUniqueOrThrow({
    where: { id },
    include: { clubMemberships: { where: { endDate: null } } },
  });
  const ownClub = athlete.clubMemberships.some((m) => m.clubId === user.clubId);
  if (!(can(user, "ATHLETE_MANAGE_ALL") || (can(user, "ATHLETE_MANAGE_OWN_CLUB") && ownClub))) redirect("/portal");
  if (athlete.status === "APPROVED") redirect(`/portal/athletes/${id}`);

  const birthDateRaw = text(formData, "birthDate");
  const birthDate = new Date(birthDateRaw);
  const personalNumber = text(formData, "personalNumber");
  if (!text(formData, "firstName") || !text(formData, "lastName") || Number.isNaN(+birthDate) || !personalNumber) {
    redirect(`/portal/athletes/${id}?error=fields`);
  }
  const clash = await db.athlete.findFirst({ where: { personalNumber, id: { not: id } } });
  if (clash) redirect(`/portal/athletes/${id}?error=exists`);

  const parentEmail = opt(formData, "parentEmail")?.toLowerCase() ?? null;
  const email = opt(formData, "email")?.toLowerCase() ?? null;
  if (isMinor(birthDate) ? !opt(formData, "parentName") || !parentEmail : !email) {
    redirect(`/portal/athletes/${id}?error=contact`);
  }

  const photoUrl = await savePhoto(formData.get("photo"), athlete.gid);
  await db.athlete.update({
    where: { id },
    data: {
      firstName: text(formData, "firstName"),
      lastName: text(formData, "lastName"),
      firstNameEn: opt(formData, "firstNameEn"),
      lastNameEn: opt(formData, "lastNameEn"),
      birthDate,
      personalNumber,
      email,
      phone: opt(formData, "phone"),
      parentName: opt(formData, "parentName"),
      parentEmail,
      parentPhone: opt(formData, "parentPhone"),
      ...(photoUrl ? { photoUrl } : {}),
      status: "PENDING",
    },
  });
  await db.auditLog.create({
    data: { userId: user.id, action: "ATHLETE_RESUBMIT", entity: "Athlete", entityId: id, detail: athlete.gid },
  });
  if (athlete.status === "REJECTED") {
    await federationNewApplication(
      "athlete",
      `${athlete.firstName} ${athlete.lastName}`,
      `შესწორებული განაცხადი ხელახლა გამოიგზავნა: ${athlete.gid}`,
    );
  }
  revalidatePath(`/portal/athletes/${id}`);
  redirect(`/portal/athletes/${id}?saved=1`);
}

export async function approveAthleteAction(formData: FormData) {
  const user = await requireUser();
  if (!can(user, "ATHLETE_APPROVE")) redirect("/portal");
  const id = text(formData, "id");
  const athlete = await db.athlete.findUniqueOrThrow({ where: { id } });
  if (athlete.status === "APPROVED") redirect(`/portal/athletes/${id}`);
  const invite = await approveAthlete(id, user.id);
  revalidatePath("/portal/athletes");
  redirect(`/portal/athletes/${id}?approved=${invite}`);
}

export async function returnAthleteAction(formData: FormData) {
  const user = await requireUser();
  if (!can(user, "ATHLETE_APPROVE")) redirect("/portal");
  const id = text(formData, "id");
  const note = text(formData, "note").slice(0, 1000);
  if (!note) redirect(`/portal/athletes/${id}?error=note`);
  await returnAthlete(id, user.id, note);
  revalidatePath("/portal/athletes");
  redirect(`/portal/athletes/${id}?returned=1`);
}

// (Re)send the cabinet invite — e.g. the first e-mail got lost, or the
// address changed. Optional override address.
export async function sendInviteAction(formData: FormData) {
  const user = await requireUser();
  if (!can(user, "ATHLETE_MANAGE_ALL")) redirect("/portal");
  const id = text(formData, "id");
  const athlete = await db.athlete.findUniqueOrThrow({ where: { id } });
  if (athlete.status !== "APPROVED") redirect(`/portal/athletes/${id}`);
  const result = await inviteAthlete(id, opt(formData, "email") ?? undefined);
  await db.auditLog.create({
    data: { userId: user.id, action: "ATHLETE_INVITE", entity: "Athlete", entityId: id, detail: `${athlete.gid}: ${result}` },
  });
  redirect(`/portal/athletes/${id}?invite=${result}`);
}

// Club (own athletes) or federation: replace an athlete's photo.
export async function uploadAthletePhotoAction(formData: FormData) {
  const user = await requireUser();
  const id = text(formData, "id");
  const athlete = await db.athlete.findUniqueOrThrow({
    where: { id },
    include: { clubMemberships: { where: { endDate: null } } },
  });
  const ownClub = athlete.clubMemberships.some((m) => m.clubId === user.clubId);
  if (!(can(user, "ATHLETE_MANAGE_ALL") || (can(user, "ATHLETE_MANAGE_OWN_CLUB") && ownClub))) redirect("/portal");
  const url = await savePhoto(formData.get("photo"), athlete.gid);
  const back = String(formData.get("back") ?? "");
  const ret = back.startsWith("/portal/") ? back : `/portal/athletes/${id}`;
  const sep = ret.includes("?") ? "&" : "?";
  if (!url) redirect(`${ret}${sep}photo=bad`);
  await db.athlete.update({ where: { id }, data: { photoUrl: url } });
  await pushAthletePass(id);
  revalidatePath(`/athletes/${id}`);
  revalidatePath("/portal/athletes");
  revalidatePath("/portal/solo");
  redirect(`${ret}${sep}photo=ok`);
}

// Step-1 check on the registration form (before any SMS/e-mail code is sent):
// is this person already in the database — active, in the archive, or without a studio?
export async function checkExistingAthlete(input: { personalNumber: string; firstName: string; lastName: string; birthDate: string }): Promise<{ gid: string; where: ExistingWhere; id?: string } | null> {
  const user = await requireUser();
  if (!can(user, "ATHLETE_MANAGE_ALL") && !can(user, "ATHLETE_MANAGE_OWN_CLUB")) return null;
  const birthDate = new Date(input.birthDate);
  const personalNumber = String(input.personalNumber ?? "").replace(/\s+/g, "").toUpperCase();
  if (!personalNumber || Number.isNaN(+birthDate)) return null;
  const e = await findExistingAthlete(personalNumber, String(input.firstName ?? "").trim(), String(input.lastName ?? "").trim(), birthDate);
  if (!e) return null;
  const where: ExistingWhere = !e.isActive ? "archived" : e.clubMemberships.length ? "club" : "nostudio";
  return { gid: e.gid, where, id: can(user, "ATHLETE_MANAGE_ALL") ? e.id : undefined };
}
