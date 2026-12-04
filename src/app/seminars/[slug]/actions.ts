"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SeminarParticipantRole, SeminarSessionKind } from "@prisma/client";
import { db } from "@/lib/db";
import { currentUser, isStaff } from "@/lib/seminars";

// Which session kinds each kind of participant may sign up for.
const ALLOWED: Record<SeminarParticipantRole, SeminarSessionKind[]> = {
  ATHLETE: ["GROUP_MASTERCLASS"],
  COACH: ["GROUP_MASTERCLASS", "JUDGES_SEMINAR"],
  JUDGE: ["JUDGES_SEMINAR", "QUALIFICATION_EXAM"],
};

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function loadSeminar(slug: string) {
  const user = await currentUser();
  const staff = isStaff(user);
  const seminar = await db.seminar.findUnique({ where: { slug } });
  if (!seminar || (!seminar.isPublished && !staff)) redirect("/seminars");
  return { seminar, staff, user };
}

function isClosed(s: { registrationDeadline: Date | null }, staff: boolean) {
  return !staff && !!s.registrationDeadline && s.registrationDeadline.getTime() < Date.now();
}

// ── Name / surname / studio sign-up — no account needed ──
export async function registerParticipant(formData: FormData) {
  const slug = str(formData, "slug");
  const role = str(formData, "role") as SeminarParticipantRole;
  const tab = role === "COACH" ? "coach" : role === "JUDGE" ? "judge" : "athlete";
  const back = (q: string) => `/seminars/${slug}?${q}&tab=${tab}#register`;

  const { seminar, staff, user } = await loadSeminar(slug);
  if (!ALLOWED[role]) redirect(`/seminars/${slug}#register`);
  // honeypot: real people leave this empty
  if (str(formData, "website")) redirect(back("ok=1"));
  if ((!seminar.registrationOpen && !staff) || isClosed(seminar, staff)) redirect(back("error=closed"));

  const firstName = str(formData, "firstName");
  const lastName = str(formData, "lastName");
  const clubName = str(formData, "club");
  const phone = str(formData, "phone");
  const email = str(formData, "email") || null;
  const note = str(formData, "note") || null;
  const sessionIds = [...new Set(formData.getAll("session").map(String))];
  if (!firstName || !lastName || !clubName || !phone) redirect(back("error=fields"));
  if (!sessionIds.length) redirect(back("error=choose"));

  const sessions = await db.seminarSession.findMany({
    where: { id: { in: sessionIds }, seminarId: seminar.id, kind: { in: ALLOWED[role] } },
  });
  if (sessions.length !== sessionIds.length) redirect(back("error=choose"));

  const fullName = `${firstName} ${lastName}`;
  let created = 0;
  for (const s of sessions) {
    const dup = await db.seminarRegistration.findFirst({
      where: {
        sessionId: s.id,
        role,
        fullName: { equals: fullName, mode: "insensitive" },
        status: { not: "CANCELLED" },
      },
    });
    if (dup) continue;
    // Group masterclasses confirm automatically while seats remain;
    // judges' seminars and exams wait for the federation.
    let status: "PENDING" | "CONFIRMED" | "WAITLIST" = "PENDING";
    if (s.kind === "GROUP_MASTERCLASS") {
      const taken = s.capacity
        ? await db.seminarRegistration.count({ where: { sessionId: s.id, status: "CONFIRMED" } })
        : 0;
      status = s.capacity && taken >= s.capacity ? "WAITLIST" : "CONFIRMED";
    }
    await db.seminarRegistration.create({
      data: {
        seminarId: seminar.id,
        sessionId: s.id,
        role,
        fullName,
        clubName,
        phone,
        email,
        note,
        status,
        registeredById: user?.id ?? null,
      },
    });
    created++;
  }
  revalidatePath(`/portal/seminars/${seminar.id}`);
  revalidatePath(`/seminars/${slug}`);
  redirect(back(`ok=${created || "dup"}`));
}

// ── Individual masterclass request (also no account) ──
export async function requestIndividual(formData: FormData) {
  const slug = str(formData, "slug");
  const back = (q: string) => `/seminars/${slug}?${q}&tab=individual#register`;
  const { seminar, staff, user } = await loadSeminar(slug);
  if (str(formData, "website")) redirect(back("ok=ind"));
  if ((!seminar.individualOpen && !staff) || isClosed(seminar, staff)) redirect(back("error=closed"));

  const firstName = str(formData, "firstName");
  const lastName = str(formData, "lastName");
  const clubName = str(formData, "club");
  const phone = str(formData, "phone");
  const coachId = str(formData, "coach");
  if (!firstName || !lastName || !clubName || !phone || !coachId) redirect(back("error=fields"));

  const coach = await db.seminarCoach.findFirst({ where: { id: coachId, seminarId: seminar.id } });
  if (!coach) redirect(back("error=fields"));

  const disciplineRaw = str(formData, "discipline");
  const discipline = disciplineRaw === "STANDARD" || disciplineRaw === "LATIN" ? disciplineRaw : coach.discipline;
  const lessons = Math.min(5, Math.max(1, parseInt(str(formData, "lessons") || "1", 10) || 1));
  const dayRaw = str(formData, "day");
  const preferredDay = dayRaw ? new Date(`${dayRaw}T00:00:00+04:00`) : null;
  if (preferredDay && (Number.isNaN(+preferredDay) || preferredDay < new Date(seminar.startDate.getTime() - 864e5) || preferredDay > new Date(seminar.endDate.getTime() + 864e5))) {
    redirect(back("error=day"));
  }

  const fullName = `${firstName} ${lastName}`;
  const open = await db.seminarIndividualRequest.findFirst({
    where: {
      seminarId: seminar.id,
      coachId,
      fullName: { equals: fullName, mode: "insensitive" },
      status: { in: ["PENDING", "SCHEDULED"] },
    },
  });
  if (open) redirect(back("error=exists"));

  await db.seminarIndividualRequest.create({
    data: {
      seminarId: seminar.id,
      coachId,
      fullName,
      clubName,
      partnerName: str(formData, "partner") || null,
      discipline,
      lessons,
      preferredDay,
      preferredTime: str(formData, "time") || null,
      note: str(formData, "note") || null,
      contactPhone: phone,
      requestedById: user?.id ?? null,
    },
  });
  revalidatePath(`/portal/seminars/${seminar.id}`);
  redirect(back("ok=ind"));
}
