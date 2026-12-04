"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SeminarParticipantRole, SeminarSessionKind } from "@prisma/client";
import { db } from "@/lib/db";
import { currentUser, isStaff } from "@/lib/seminars";
import { normalizeGePhone, verifyOtp } from "@/lib/gosms";

// Which session kinds each kind of participant may sign up for.
const ALLOWED: Record<SeminarParticipantRole, SeminarSessionKind[]> = {
  ATHLETE: ["GROUP_MASTERCLASS"],
  COACH: ["GROUP_MASTERCLASS", "JUDGES_SEMINAR"],
  JUDGE: ["JUDGES_SEMINAR", "QUALIFICATION_EXAM"],
};

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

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
  const email = str(formData, "email") || null;
  const note = str(formData, "note") || null;
  const sessionIds = [...new Set(formData.getAll("session").map(String))];
  if (!firstName || !lastName || !clubName) redirect(back("error=fields"));
  if (!sessionIds.length) redirect(back("error=choose"));
  const phone = await checkPhone(formData);
  if (!phone) redirect(back("error=sms"));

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
  const phone = await checkPhone(formData);
  if (!phone) redirect(back("error=sms"));

  const disciplineRaw = str(formData, "discipline");
  const discipline = disciplineRaw === "STANDARD" || disciplineRaw === "LATIN" ? disciplineRaw : null;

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
            partnerName: str(formData, "partner") || null,
            discipline,
            note: str(formData, "note") || null,
          },
        });
        if (r.count !== 1) throw new Error("slot-taken");
      }
      return true;
    })
    .catch(() => false);
  if (!booked) redirect(back("error=taken"));

  revalidatePath(`/portal/seminars/${seminar.id}`);
  revalidatePath(`/seminars/${slug}`);
  redirect(back("ok=ind"));
}
