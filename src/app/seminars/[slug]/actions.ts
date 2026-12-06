"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SeminarParticipantRole } from "@prisma/client";
import { db } from "@/lib/db";
import { currentUser, isStaff } from "@/lib/seminars";
import { normalizeGePhone, verifyOtp } from "@/lib/gosms";
import { seminarRegistered, seminarSlotsBooked } from "@/lib/notify";

const ROLES: SeminarParticipantRole[] = ["ATHLETE", "COACH", "JUDGE"];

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
  const tab = role === "COACH" ? "coach" : role === "JUDGE" ? "judge" : "athlete";
  const back = (q: string) => `/seminars/${slug}?${q}&tab=${tab}#register`;

  const { seminar, staff, user } = await loadSeminar(slug);
  if (!ROLES.includes(role)) redirect(`/seminars/${slug}#register`);
  // honeypot: real people leave this empty
  if (str(formData, "website")) redirect(back("ok=1"));
  if ((!seminar.registrationOpen && !staff) || isClosed(seminar, staff)) redirect(back("error=closed"));

  const firstName = str(formData, "firstName");
  const lastName = str(formData, "lastName");
  // judges register personally — no studio / club
  const clubName = role === "JUDGE" ? "" : str(formData, "club");
  if (!firstName || !lastName || (role !== "JUDGE" && !clubName)) redirect(back("error=fields"));
  const email = readEmail(formData);
  if (!email) redirect(back("error=email"));
  const phone = await checkPhone(formData);
  if (!phone) redirect(back("error=sms"));

  const fullName = `${firstName} ${lastName}`;
  const dup = await db.seminarRegistration.findFirst({
    where: { seminarId: seminar.id, role, fullName: { equals: fullName, mode: "insensitive" }, status: { not: "CANCELLED" } },
  });
  if (dup) {
    // Already registered: keep the record, but (phone is verified) mail the confirmation again to the address entered.
    if (!dup.email) await db.seminarRegistration.update({ where: { id: dup.id }, data: { email } });
    const again = await db.seminar.findUnique(withSessions(seminar.id));
    if (again) await seminarRegistered(email, again, { fullName, role, clubName: dup.clubName });
    redirect(back("ok=dup"));
  }

  await db.seminarRegistration.create({
    data: { seminarId: seminar.id, sessionId: null, role, fullName, clubName: clubName || null, phone, email, status: "CONFIRMED", registeredById: user?.id ?? null },
  });
  const full = await db.seminar.findUnique(withSessions(seminar.id));
  if (full) await seminarRegistered(email, full, { fullName, role, clubName: clubName || null });
  revalidatePath(`/portal/seminars/${seminar.id}`);
  revalidatePath(`/seminars/${slug}`);
  redirect(back("ok=1"));
}

// ── Private lessons: book free slots (needs SMS-verified phone) ──
export async function bookSlots(formData: FormData) {
  const slug = str(formData, "slug");
  const back = (q: string) => `/seminars/${slug}?${q}&tab=individual#register`;
  const { seminar, staff } = await loadSeminar(slug);
  if (str(formData, "website")) redirect(back("ok=ind"));
  if ((!seminar.individualOpen && !staff) || isClosed(seminar, staff)) redirect(back("error=closed"));

  const firstName = str(formData, "firstName");
  const lastName = str(formData, "lastName");
  const clubName = str(formData, "club");
  const slotIds = [...new Set(formData.getAll("slot").map(String))];
  if (!firstName || !lastName || !clubName) redirect(back("error=fields"));
  if (slotIds.length === 0) redirect(back("error=slot"));
  if (slotIds.length > 4) redirect(back("error=toomany"));
  const email = readEmail(formData);
  if (!email) redirect(back("error=email"));
  const phone = await checkPhone(formData);
  if (!phone) redirect(back("error=sms"));

  // Atomic: each slot is claimed with UPDATE ... WHERE bookedAt IS NULL; if any
  // slot was taken meanwhile, everything is rolled back.
  const booked = await db
    .$transaction(async (tx) => {
      for (const id of slotIds) {
        const r = await tx.seminarSlot.updateMany({
          where: { id, seminarId: seminar.id, bookedAt: null },
          data: {
            bookedAt: new Date(),
            fullName: `${firstName} ${lastName}`,
            clubName,
            phone,
            email,
            partnerName: [str(formData, "partnerFirst"), str(formData, "partnerLast")].filter(Boolean).join(" ") || null,
            note: str(formData, "note") || null,
          },
        });
        if (r.count !== 1) throw new Error("slot-taken");
      }
      return true;
    })
    .catch(() => false);
  if (!booked) redirect(back("error=taken"));

  const [full, taken] = await Promise.all([
    db.seminar.findUnique(withSessions(seminar.id)),
    db.seminarSlot.findMany({ where: { id: { in: slotIds } }, include: { coach: true } }),
  ]);
  if (full) {
    await seminarSlotsBooked(email, full, {
      fullName: `${firstName} ${lastName}`,
      clubName,
      slots: taken.map((x) => ({ startsAt: x.startsAt, endsAt: x.endsAt, coach: x.coach.name, room: x.room })),
    });
  }

  revalidatePath(`/portal/seminars/${seminar.id}`);
  revalidatePath(`/seminars/${slug}`);
  redirect(back("ok=ind"));
}
