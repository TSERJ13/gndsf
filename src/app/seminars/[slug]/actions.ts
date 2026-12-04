"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { canActForAthlete, currentUser, isStaff } from "@/lib/seminars";
import { can } from "@/lib/rbac";

async function loadOpenSeminar(slug: string, userIsStaff: boolean) {
  const seminar = await db.seminar.findUnique({ where: { slug } });
  if (!seminar || (!seminar.isPublished && !userIsStaff)) redirect("/seminars");
  return seminar;
}

function closed(seminar: { registrationDeadline: Date | null }, staff: boolean) {
  return !staff && !!seminar.registrationDeadline && seminar.registrationDeadline.getTime() < Date.now();
}

// ── Athletes (logged in): register one or more athletes to sessions ──
export async function registerAthletes(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const user = await currentUser();
  if (!user) redirect("/login");
  const staff = isStaff(user);
  const seminar = await loadOpenSeminar(slug, staff);
  const back = `/seminars/${slug}`;

  if (!seminar.registrationOpen && !staff) redirect(`${back}?error=closed#register`);
  if (closed(seminar, staff)) redirect(`${back}?error=closed#register`);

  const athleteIds = [...new Set(formData.getAll("athlete").map(String))];
  const sessionIds = [...new Set(formData.getAll("session").map(String))];
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const note = String(formData.get("note") ?? "").trim() || null;
  if (!athleteIds.length || !sessionIds.length) redirect(`${back}?error=choose#register`);

  const sessions = await db.seminarSession.findMany({
    where: { id: { in: sessionIds }, seminarId: seminar.id },
  });
  if (sessions.length !== sessionIds.length) redirect(`${back}?error=choose#register`);

  const athletes = await db.athlete.findMany({
    where: { id: { in: athleteIds } },
    include: { clubMemberships: { where: { endDate: null }, include: { club: true }, take: 1 } },
  });
  let created = 0;
  let skipped = 0;
  for (const a of athletes) {
    if (!(await canActForAthlete(user, a.id))) redirect(`${back}?error=forbidden#register`);
    for (const s of sessions) {
      const exists = await db.seminarRegistration.findUnique({
        where: { sessionId_athleteId: { sessionId: s.id, athleteId: a.id } },
      });
      if (exists && exists.status !== "CANCELLED") {
        skipped++;
        continue;
      }
      // Group masterclasses confirm automatically while seats remain;
      // judges' seminars and exams wait for the federation.
      let status: "PENDING" | "CONFIRMED" | "WAITLIST" = "PENDING";
      if (s.kind === "GROUP_MASTERCLASS") {
        const taken = s.capacity
          ? await db.seminarRegistration.count({ where: { sessionId: s.id, status: "CONFIRMED" } })
          : 0;
        status = s.capacity && taken >= s.capacity ? "WAITLIST" : "CONFIRMED";
      }
      const data = {
        seminarId: seminar.id,
        sessionId: s.id,
        athleteId: a.id,
        fullName: `${a.firstName} ${a.lastName}`,
        email: a.email ?? a.parentEmail ?? null,
        phone: phone ?? a.phone ?? a.parentPhone ?? null,
        clubName: a.clubMemberships[0]?.club.name ?? null,
        status,
        note,
        registeredById: user.id,
      };
      if (exists) await db.seminarRegistration.update({ where: { id: exists.id }, data });
      else await db.seminarRegistration.create({ data });
      created++;
    }
  }
  await db.auditLog.create({
    data: {
      userId: user.id,
      action: "SEMINAR_REGISTER",
      entity: "Seminar",
      entityId: seminar.id,
      detail: `${created} new, ${skipped} already registered`,
    },
  });
  revalidatePath(`/seminars/${slug}`);
  revalidatePath(`/portal/seminars/${seminar.id}`);
  redirect(`${back}?ok=${created}#register`);
}

// ── Judges / non-athletes (no account needed): judges' seminar + exam ──
export async function registerGuest(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const user = await currentUser();
  const staff = isStaff(user);
  const seminar = await loadOpenSeminar(slug, staff);
  const back = `/seminars/${slug}`;

  // honeypot: real people leave this empty
  if (String(formData.get("website") ?? "")) redirect(`${back}?ok=1#judges`);
  if ((!seminar.registrationOpen && !staff) || closed(seminar, staff)) redirect(`${back}?error=closed#judges`);

  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const clubName = String(formData.get("clubName") ?? "").trim() || null;
  const sessionIds = [...new Set(formData.getAll("session").map(String))];
  if (!fullName || !email.includes("@") || !phone || !sessionIds.length) redirect(`${back}?error=guest#judges`);

  const sessions = await db.seminarSession.findMany({
    where: {
      id: { in: sessionIds },
      seminarId: seminar.id,
      kind: { in: ["JUDGES_SEMINAR", "QUALIFICATION_EXAM"] },
    },
  });
  if (sessions.length !== sessionIds.length) redirect(`${back}?error=guest#judges`);

  for (const s of sessions) {
    const dup = await db.seminarRegistration.findFirst({
      where: { sessionId: s.id, athleteId: null, email, status: { not: "CANCELLED" } },
    });
    if (dup) continue;
    await db.seminarRegistration.create({
      data: {
        seminarId: seminar.id,
        sessionId: s.id,
        fullName,
        email,
        phone,
        clubName,
        status: "PENDING",
        registeredById: user?.id ?? null,
      },
    });
  }
  revalidatePath(`/portal/seminars/${seminar.id}`);
  redirect(`${back}?ok=guest#judges`);
}

// ── Individual masterclass request ──
export async function requestIndividual(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const user = await currentUser();
  if (!user) redirect("/login");
  const staff = isStaff(user);
  const seminar = await loadOpenSeminar(slug, staff);
  const back = `/seminars/${slug}/individual`;
  if ((!seminar.individualOpen && !staff) || closed(seminar, staff)) redirect(`${back}?error=closed`);

  const coachId = String(formData.get("coach") ?? "");
  const athleteId = String(formData.get("athlete") ?? "");
  const partnerRaw = String(formData.get("partner") ?? "");
  const disciplineRaw = String(formData.get("discipline") ?? "");
  const lessons = Math.min(5, Math.max(1, parseInt(String(formData.get("lessons") ?? "1"), 10) || 1));
  const dayRaw = String(formData.get("day") ?? "");
  const preferredTime = String(formData.get("time") ?? "").trim() || null;
  const note = String(formData.get("note") ?? "").trim() || null;
  const contactPhone = String(formData.get("phone") ?? "").trim() || null;

  const coach = await db.seminarCoach.findFirst({ where: { id: coachId, seminarId: seminar.id } });
  if (!coach || !athleteId) redirect(`${back}?error=fields`);
  if (!(await canActForAthlete(user, athleteId))) redirect(`${back}?error=forbidden`);

  const discipline = disciplineRaw === "STANDARD" || disciplineRaw === "LATIN" ? disciplineRaw : coach.discipline;
  const preferredDay = dayRaw ? new Date(`${dayRaw}T00:00:00+04:00`) : null;
  if (preferredDay && (Number.isNaN(+preferredDay) || preferredDay < new Date(seminar.startDate.getTime() - 864e5) || preferredDay > new Date(seminar.endDate.getTime() + 864e5))) {
    redirect(`${back}?error=day`);
  }

  const partnerAthleteId = partnerRaw && partnerRaw !== athleteId ? partnerRaw : null;
  if (partnerAthleteId) {
    const p = await db.athlete.findUnique({ where: { id: partnerAthleteId } });
    if (!p) redirect(`${back}?error=fields`);
  }

  const open = await db.seminarIndividualRequest.findFirst({
    where: { seminarId: seminar.id, coachId, athleteId, status: { in: ["PENDING", "SCHEDULED"] } },
  });
  if (open) redirect(`${back}?error=exists`);

  const r = await db.seminarIndividualRequest.create({
    data: {
      seminarId: seminar.id,
      coachId,
      athleteId,
      partnerAthleteId,
      discipline,
      lessons,
      preferredDay,
      preferredTime,
      note,
      contactPhone,
      requestedById: user.id,
    },
  });
  await db.auditLog.create({
    data: { userId: user.id, action: "SEMINAR_INDIVIDUAL_REQUEST", entity: "SeminarIndividualRequest", entityId: r.id, detail: coach.name },
  });
  revalidatePath(`/portal/seminars/${seminar.id}`);
  redirect(`${back}?ok=1`);
}

// ── Cancel own registration / request ──
export async function cancelRegistration(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const id = String(formData.get("id"));
  const slug = String(formData.get("slug"));
  const reg = await db.seminarRegistration.findUnique({ where: { id } });
  if (!reg) redirect(`/seminars/${slug}`);
  const allowed =
    can(user, "SEMINAR_MANAGE") ||
    reg.registeredById === user.id ||
    (reg.athleteId ? await canActForAthlete(user, reg.athleteId) : false);
  if (!allowed) redirect(`/seminars/${slug}`);
  await db.seminarRegistration.update({ where: { id }, data: { status: "CANCELLED" } });
  revalidatePath(`/seminars/${slug}`);
  revalidatePath(`/portal/seminars/${reg.seminarId}`);
  redirect(`/seminars/${slug}?cancelled=1#mine`);
}

export async function cancelRequest(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const id = String(formData.get("id"));
  const slug = String(formData.get("slug"));
  const r = await db.seminarIndividualRequest.findUnique({ where: { id } });
  if (!r) redirect(`/seminars/${slug}`);
  const allowed = can(user, "SEMINAR_MANAGE") || r.requestedById === user.id || (await canActForAthlete(user, r.athleteId));
  if (!allowed) redirect(`/seminars/${slug}`);
  await db.seminarIndividualRequest.update({ where: { id }, data: { status: "CANCELLED" } });
  revalidatePath(`/seminars/${slug}`);
  revalidatePath(`/portal/seminars/${r.seminarId}`);
  redirect(`/seminars/${slug}?cancelled=1#mine`);
}
