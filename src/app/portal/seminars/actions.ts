"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Discipline, SeminarRegStatus, SeminarRequestStatus, SeminarSessionKind } from "@prisma/client";
import { db } from "@/lib/db";
import { requireCapability } from "@/lib/rbac";
import { parseTbilisi } from "@/lib/seminars";
import { slugify } from "@/lib/slug";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => str(f, k) || null;
const disc = (v: string | null): Discipline | null => (v === "STANDARD" || v === "LATIN" ? v : null);

function refresh(id?: string) {
  revalidatePath("/portal/seminars");
  if (id) revalidatePath(`/portal/seminars/${id}`);
  revalidatePath("/seminars");
}

async function audit(userId: string, action: string, entityId: string, detail?: string) {
  await db.auditLog.create({ data: { userId, action, entity: "Seminar", entityId, detail } });
}

export async function createSeminar(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const title = str(formData, "title");
  const city = str(formData, "city");
  const start = parseTbilisi(str(formData, "startDate"));
  const end = parseTbilisi(str(formData, "endDate"));
  if (!title || !city || !start || !end || end < start) redirect("/portal/seminars?error=fields");

  let slug = slugify(str(formData, "titleEn") || title);
  if (await db.seminar.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
  const s = await db.seminar.create({
    data: {
      slug,
      title,
      titleEn: opt(formData, "titleEn"),
      city,
      venue: opt(formData, "venue"),
      startDate: start,
      // end of the last day
      endDate: new Date(end.getTime() + 864e5 - 60_000),
      contactPhone: opt(formData, "contactPhone"),
    },
  });
  await audit(user.id, "SEMINAR_CREATE", s.id, title);
  refresh();
  redirect(`/portal/seminars/${s.id}?ok=created`);
}

export async function updateSeminar(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const start = parseTbilisi(str(formData, "startDate"));
  const end = parseTbilisi(str(formData, "endDate"));
  if (!str(formData, "title") || !str(formData, "city") || !start || !end) redirect(`/portal/seminars/${id}?error=fields`);
  await db.seminar.update({
    where: { id },
    data: {
      title: str(formData, "title"),
      titleEn: opt(formData, "titleEn"),
      description: opt(formData, "description"),
      city: str(formData, "city"),
      venue: opt(formData, "venue"),
      startDate: start,
      endDate: new Date(end.getTime() + 864e5 - 60_000),
      registrationDeadline: parseTbilisi(str(formData, "registrationDeadline")),
      contactPhone: opt(formData, "contactPhone"),
      isPublished: formData.get("isPublished") === "on",
      registrationOpen: formData.get("registrationOpen") === "on",
      individualOpen: formData.get("individualOpen") === "on",
    },
  });
  await audit(user.id, "SEMINAR_UPDATE", id);
  refresh(id);
  redirect(`/portal/seminars/${id}?ok=saved`);
}

export async function deleteSeminar(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const s = await db.seminar.delete({ where: { id } });
  await audit(user.id, "SEMINAR_DELETE", id, s.title);
  refresh();
  redirect("/portal/seminars?ok=deleted");
}

export async function addCoach(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const seminarId = str(formData, "seminarId");
  if (!str(formData, "name")) redirect(`/portal/seminars/${seminarId}?error=fields`);
  const count = await db.seminarCoach.count({ where: { seminarId } });
  await db.seminarCoach.create({
    data: {
      seminarId,
      name: str(formData, "name"),
      nameEn: opt(formData, "nameEn"),
      country: opt(formData, "country"),
      photoUrl: opt(formData, "photoUrl"),
      discipline: disc(opt(formData, "discipline")),
      bio: opt(formData, "bio"),
      sortOrder: count,
    },
  });
  await audit(user.id, "SEMINAR_COACH_ADD", seminarId, str(formData, "name"));
  refresh(seminarId);
  redirect(`/portal/seminars/${seminarId}?ok=coach#coaches`);
}

export async function deleteCoach(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const c = await db.seminarCoach.delete({ where: { id } });
  await audit(user.id, "SEMINAR_COACH_DELETE", c.seminarId, c.name);
  refresh(c.seminarId);
  redirect(`/portal/seminars/${c.seminarId}?ok=deleted#coaches`);
}

export async function addSession(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const seminarId = str(formData, "seminarId");
  const startsAt = parseTbilisi(str(formData, "startsAt"));
  const endsAt = parseTbilisi(str(formData, "endsAt"));
  if (!str(formData, "title") || !startsAt || !endsAt || endsAt <= startsAt) redirect(`/portal/seminars/${seminarId}?error=session#sessions`);
  const cap = parseInt(str(formData, "capacity"), 10);
  const price = parseInt(str(formData, "priceGel"), 10);
  await db.seminarSession.create({
    data: {
      seminarId,
      coachId: opt(formData, "coachId"),
      kind: str(formData, "kind") as SeminarSessionKind,
      discipline: disc(opt(formData, "discipline")),
      title: str(formData, "title"),
      startsAt,
      endsAt,
      room: opt(formData, "room"),
      capacity: Number.isFinite(cap) && cap > 0 ? cap : null,
      priceGel: Number.isFinite(price) && price >= 0 ? price : null,
      notes: opt(formData, "notes"),
    },
  });
  await audit(user.id, "SEMINAR_SESSION_ADD", seminarId, str(formData, "title"));
  refresh(seminarId);
  redirect(`/portal/seminars/${seminarId}?ok=session#sessions`);
}

export async function deleteSession(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const s = await db.seminarSession.delete({ where: { id } });
  await audit(user.id, "SEMINAR_SESSION_DELETE", s.seminarId, s.title);
  refresh(s.seminarId);
  redirect(`/portal/seminars/${s.seminarId}?ok=deleted#sessions`);
}

export async function setRegistrationStatus(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const status = str(formData, "status") as SeminarRegStatus;
  const r = await db.seminarRegistration.update({ where: { id }, data: { status } });
  await audit(user.id, "SEMINAR_REG_STATUS", r.seminarId, `${r.fullName}: ${status}`);
  refresh(r.seminarId);
  redirect(`/portal/seminars/${r.seminarId}?ok=saved#registrations`);
}

export async function scheduleRequest(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const status = str(formData, "status") as SeminarRequestStatus;
  const start = parseTbilisi(str(formData, "scheduledStart"));
  const end = parseTbilisi(str(formData, "scheduledEnd"));
  const r0 = await db.seminarIndividualRequest.findUniqueOrThrow({ where: { id } });
  if (status === "SCHEDULED" && (!start || !end || end <= start)) redirect(`/portal/seminars/${r0.seminarId}?error=slot#requests`);
  const r = await db.seminarIndividualRequest.update({
    where: { id },
    data: {
      status,
      scheduledStart: status === "SCHEDULED" ? start : null,
      scheduledEnd: status === "SCHEDULED" ? end : null,
      adminNote: opt(formData, "adminNote"),
    },
  });
  await audit(user.id, "SEMINAR_REQUEST_UPDATE", r.seminarId, `${id}: ${status}`);
  refresh(r.seminarId);
  redirect(`/portal/seminars/${r.seminarId}?ok=saved#requests`);
}
