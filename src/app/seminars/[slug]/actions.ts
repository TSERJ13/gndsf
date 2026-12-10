"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { SeminarParticipantRole } from "@prisma/client";
import { db } from "@/lib/db";
import { currentUser, isStaff } from "@/lib/seminars";
import { normalizeGePhone, verifyOtp } from "@/lib/gosms";
import { seminarRegistered, seminarIndividualRequested } from "@/lib/notify";

const ROLES: SeminarParticipantRole[] = ["ATHLETE", "COACH", "SEMINAR_JUDGE", "JUDGE"];
const MAX_REPEATS = 5; // same name, same role, same seminar

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// The confirmation (with the programme) is mailed here, so a working address is mandatory.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const readEmail = (f: FormData) => {
  const e = str(f, "email").toLowerCase();
  return e.length <= 120 && EMAIL_RE.test(e) ? e : null;
};

const withSessions = (id: string) => ({ where: { id }, include: { sessions: { orderBy: { startsAt: "asc" as const } } } });

// Phone must be a Georgian mobile and the SMS code must verify with GoSMS.
async function checkPhone(formData: FormData): Promise<string | null> {
  const phone = normalizeGePhone(str(formData, "phone"));
  const hash = str(formData, "otpHash");
  const code = str(formData, "code");
  if (!phone || !hash || !code) return null;
  return (await verifyOtp(phone, hash, code)) ? phone : null;
}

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

// ── Name / surname / studio sign-up — no account needed, one registration per person ──
export async function registerParticipant(formData: FormData) {
  const slug = str(formData, "slug");
  const role = str(formData, "role") as SeminarParticipantRole;
  const tab = role === "COACH" ? "coach" : role === "JUDGE" ? "judge" : role === "SEMINAR_JUDGE" ? "referee" : "athlete";
  const back = (q: string) => `/seminars/${slug}?${q}&tab=${tab}${q.startsWith("ok=") ? "#done" : "#register"}`;

  const { seminar, staff, user } = await loadSeminar(slug);
  if (!ROLES.includes(role)) redirect(`/seminars/${slug}#register`);
  // honeypot: real people leave this empty
  if (str(formData, "website")) redirect(back("ok=1"));
  if ((!seminar.registrationOpen && !staff) || isClosed(seminar, staff)) redirect(back("error=closed"));

  const firstName = str(formData, "firstName");
  const lastName = str(formData, "lastName");
  // judges (exam or seminar) register personally — no studio / club
  const noClub = role === "JUDGE" || role === "SEMINAR_JUDGE";
  const clubName = noClub ? "" : str(formData, "club");
  if (!firstName || !lastName || (!noClub && !clubName)) redirect(back("error=fields"));
  const email = readEmail(formData);
  if (!email) redirect(back("error=email"));
  // judges also choose which qualification exam (category 3, 2 or 1) they sit
  const examCategory = role === "JUDGE" ? parseInt(str(formData, "examCategory"), 10) : null;
  if (role === "JUDGE" && ![1, 2, 3].includes(examCategory ?? 0)) redirect(back("error=exam"));
  const phone = await checkPhone(formData);
  if (!phone) redirect(back("error=sms"));

  const fullName = `${firstName} ${lastName}`;
  const dup = await db.seminarRegistration.findFirst({
    where: { seminarId: seminar.id, role, fullName: { equals: fullName, mode: "insensitive" }, status: { not: "CANCELLED" } },
  });
  if (dup) {
    // The same name signing up again and again is not normal: after MAX_REPEATS repeats we stop.
    if (dup.repeatCount >= MAX_REPEATS) redirect(back("error=repeat"));
    await db.seminarRegistration.update({ where: { id: dup.id }, data: { repeatCount: { increment: 1 } } });
    // Already registered: keep the record, but (phone is verified) mail the confirmation again to the address entered.
    if (!dup.email || (examCategory && dup.examCategory !== examCategory)) {
      await db.seminarRegistration.update({ where: { id: dup.id }, data: { email: dup.email ?? email, ...(examCategory ? { examCategory } : {}) } });
    }
    const again = await db.seminar.findUnique(withSessions(seminar.id));
    if (again) after(() => seminarRegistered(email, again, { fullName, role, clubName: dup.clubName }).catch((e) => console.error("mail", e)));
    redirect(back("ok=dup"));
  }

  await db.seminarRegistration.create({
    data: { seminarId: seminar.id, sessionId: null, role, fullName, clubName: clubName || null, phone, email, examCategory, status: "CONFIRMED", registeredById: user?.id ?? null },
  });
  const full = await db.seminar.findUnique(withSessions(seminar.id));
  if (full) after(() => seminarRegistered(email, full, { fullName, role, clubName: clubName || null }).catch((e) => console.error("mail", e)));
  revalidatePath(`/portal/seminars/${seminar.id}`);
  revalidatePath(`/seminars/${slug}`);
  redirect(back("ok=1"));
}

// ── Private lessons: a plain request (no coach / time / lesson count to pick).
// The organizer agrees the coach and time afterwards. Needs an SMS-verified phone. ──
export async function requestIndividual(formData: FormData) {
  const slug = str(formData, "slug");
  const back = (q: string) => `/seminars/${slug}?${q}&tab=individual${q.startsWith("ok=") ? "#done" : "#register"}`;
  const { seminar, staff } = await loadSeminar(slug);
  if (str(formData, "website")) redirect(back("ok=ind"));
  if ((!seminar.individualOpen && !staff) || isClosed(seminar, staff)) redirect(back("error=closed"));

  const firstName = str(formData, "firstName");
  const lastName = str(formData, "lastName");
  const clubName = str(formData, "club");
  if (!firstName || !lastName || !clubName) redirect(back("error=fields"));
  const email = readEmail(formData);
  if (!email) redirect(back("error=email"));
  const phone = await checkPhone(formData);
  if (!phone) redirect(back("error=sms"));

  const fullName = `${firstName} ${lastName}`;
  const partnerName = `${str(formData, "partnerFirstName")} ${str(formData, "partnerLastName")}`.trim().slice(0, 120) || null;
  const dup = await db.seminarIndividualRequest.findFirst({
    where: { seminarId: seminar.id, contactPhone: phone, fullName: { equals: fullName, mode: "insensitive" }, status: { not: "CANCELLED" } },
  });
  if (!dup) {
    await db.seminarIndividualRequest.create({
      data: { seminarId: seminar.id, fullName, clubName, partnerName, contactPhone: phone, email, status: "PENDING" },
    });
    const full = await db.seminar.findUnique(withSessions(seminar.id));
    if (full) after(() => seminarIndividualRequested(email, full, { fullName, clubName }).catch((e) => console.error("mail", e)));
  }

  revalidatePath(`/portal/seminars/${seminar.id}`);
  redirect(back(dup ? "ok=inddup" : "ok=ind"));
}
