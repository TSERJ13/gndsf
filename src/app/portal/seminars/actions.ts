"use server";

import { scheduleSig, type SigLesson } from "@/lib/schedule-sig";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import type { SeminarParticipantRole, Discipline, SeminarRegStatus, SeminarRequestStatus, SeminarSessionKind } from "@prisma/client";
import { db } from "@/lib/db";
import { asCurrency, fmtMoney } from "@/lib/currency";
import { seminarRequestScheduled, seminarScheduleToStaff } from "@/lib/notify";
import { buildSeminarPdf } from "@/lib/pdf/seminar-pdf";
import { loadReport } from "@/lib/seminar-report";
import { requireCapability } from "@/lib/rbac";
import { parseTbilisi, requireSeminarAccess } from "@/lib/seminars";
import { slugify } from "@/lib/slug";
import { normalizeGePhone, sendSms, smsConfigured } from "@/lib/gosms";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => str(f, k) || null;
// price field → whole GEL ≥ 0, or null when empty/invalid
const price = (f: FormData, k: string) => {
  const v = str(f, k).replace(",", ".");
  if (!v) return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? n : null;
};
const disc = (v: string | null): Discipline | null => (v === "STANDARD" || v === "LATIN" ? v : null);

function refresh(id?: string) {
  revalidatePath("/portal/seminars");
  if (id) revalidatePath(`/portal/seminars/${id}`);
  revalidatePath("/seminars");
}

async function audit(userId: string, action: string, entityId: string, detail?: string) {
  await db.auditLog.create({ data: { userId, action, entity: "Seminar", entityId, detail } });
}

// Only an active SEMINAR_ORGANIZER account may run a seminar.
async function organizerOrNull(id: string | null) {
  if (!id) return null;
  const u = await db.user.findFirst({ where: { id, role: "SEMINAR_ORGANIZER", isActive: true }, select: { id: true } });
  return u?.id ?? null;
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
  if (!str(formData, "title") || !str(formData, "city") || !start || !end) redirect(`/portal/seminars/${id}?tab=manage&error=fields`);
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
      organizerId: await organizerOrNull(opt(formData, "organizerId")),
    },
  });
  await audit(user.id, "SEMINAR_UPDATE", id);
  refresh(id);
  redirect(`/portal/seminars/${id}?tab=manage&ok=saved`);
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
  if (!str(formData, "name")) redirect(`/portal/seminars/${seminarId}?tab=manage&error=fields`);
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
      priceIndividual: price(formData, "priceIndividual"),
      sortOrder: count,
    },
  });
  await audit(user.id, "SEMINAR_COACH_ADD", seminarId, str(formData, "name"));
  refresh(seminarId);
  redirect(`/portal/seminars/${seminarId}?tab=manage&ok=coach#coaches`);
}

// Prices, currency and per-lecturer individual prices — the organizer may set them too.
export async function updatePrices(formData: FormData) {
  const id = str(formData, "id");
  const { user } = await requireSeminarAccess(id);
  const coaches = await db.seminarCoach.findMany({ where: { seminarId: id }, select: { id: true } });
  await db.$transaction([
    db.seminar.update({
      where: { id },
      data: {
        currency: asCurrency(str(formData, "currency")),
        currencyReg: asCurrency(str(formData, "currencyReg") || str(formData, "currency")),
        currencyExam: asCurrency(str(formData, "currencyExam") || str(formData, "currency")),
        currencyIndividual: asCurrency(str(formData, "currencyIndividual") || str(formData, "currency")),
        priceAthlete: price(formData, "priceAthlete"),
        priceCoach: price(formData, "priceCoach"),
        priceJudge: price(formData, "priceJudge"),
        priceExam3: price(formData, "priceExam3"),
        priceExam2: price(formData, "priceExam2"),
        priceExam1: price(formData, "priceExam1"),
        priceIndividual: price(formData, "priceIndividual"),
      },
    }),
    ...coaches.map((c) => db.seminarCoach.update({ where: { id: c.id }, data: { priceIndividual: price(formData, `coach_${c.id}`) } })),
  ]);
  await audit(user.id, "SEMINAR_PRICES", id);
  refresh(id);
  redirect(`/portal/seminars/${id}?tab=prices&ok=saved`);
}

// Lecturer photo: copy another lecturer's photo (e.g. a couple sharing one picture) or set a link.
export async function setCoachPhoto(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const from = str(formData, "from");
  const c = await db.seminarCoach.findUnique({ where: { id } });
  if (!c) redirect("/portal/seminars");
  let photoUrl: string | null = c.photoUrl;
  if (from === "__none") photoUrl = null;
  else if (from) {
    const src = await db.seminarCoach.findFirst({ where: { id: from, seminarId: c.seminarId }, select: { photoUrl: true } });
    if (src?.photoUrl) photoUrl = src.photoUrl;
  }
  await db.seminarCoach.update({ where: { id }, data: { photoUrl } });
  await audit(user.id, "SEMINAR_COACH_PHOTO", c.seminarId, c.name);
  refresh(c.seminarId);
  redirect(`/portal/seminars/${c.seminarId}?tab=manage&ok=saved#coaches`);
}

export async function deleteCoach(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const c = await db.seminarCoach.delete({ where: { id } });
  await audit(user.id, "SEMINAR_COACH_DELETE", c.seminarId, c.name);
  refresh(c.seminarId);
  redirect(`/portal/seminars/${c.seminarId}?tab=manage&ok=deleted#coaches`);
}

export async function addSession(formData: FormData) {
  const seminarId = str(formData, "seminarId");
  const { user } = await requireSeminarAccess(seminarId);
  const back = str(formData, "back") === "calendar" ? `/portal/seminars/${seminarId}?tab=calendar&cal=sessions` : `/portal/seminars/${seminarId}?tab=manage`;
  const startsAt = parseTbilisi(str(formData, "startsAt"));
  const endsAt = parseTbilisi(str(formData, "endsAt"));
  const kind = str(formData, "kind");
  if (!str(formData, "title") || !startsAt || !endsAt || endsAt <= startsAt || !["GROUP_MASTERCLASS", "JUDGES_SEMINAR", "QUALIFICATION_EXAM"].includes(kind)) redirect(`${back}&error=session#sessions`);
  const cap = parseInt(str(formData, "capacity"), 10);
  const price = parseInt(str(formData, "priceGel"), 10);
  await db.seminarSession.create({
    data: {
      seminarId,
      coachId: opt(formData, "coachId"),
      kind: kind as SeminarSessionKind,
      discipline: disc(opt(formData, "discipline")),
      title: str(formData, "title"),
      startsAt: startsAt!,
      endsAt: endsAt!,
      room: opt(formData, "room"),
      capacity: Number.isFinite(cap) && cap > 0 ? cap : null,
      priceGel: Number.isFinite(price) && price >= 0 ? price : null,
      notes: opt(formData, "notes"),
    },
  });
  await audit(user.id, "SEMINAR_SESSION_ADD", seminarId, str(formData, "title"));
  refresh(seminarId);
  redirect(`${back}&ok=session#sessions`);
}

export async function deleteSession(formData: FormData) {
  const id = str(formData, "id");
  const s0 = await db.seminarSession.findUniqueOrThrow({ where: { id } });
  const { user } = await requireSeminarAccess(s0.seminarId);
  const back = str(formData, "back") === "calendar" ? `/portal/seminars/${s0.seminarId}?tab=calendar&cal=sessions` : `/portal/seminars/${s0.seminarId}?tab=manage`;
  await db.seminarSession.delete({ where: { id } });
  await audit(user.id, "SEMINAR_SESSION_DELETE", s0.seminarId, s0.title);
  refresh(s0.seminarId);
  redirect(`${back}&ok=deleted#sessions`);
}

export async function setRegistrationStatus(formData: FormData) {
  const id = str(formData, "id");
  const status = str(formData, "status") as SeminarRegStatus;
  const r0 = await db.seminarRegistration.findUniqueOrThrow({ where: { id }, select: { seminarId: true } });
  const { user } = await requireSeminarAccess(r0.seminarId);
  const r = await db.seminarRegistration.update({ where: { id }, data: { status } });
  await audit(user.id, "SEMINAR_REG_STATUS", r.seminarId, `${r.fullName}: ${status}`);
  refresh(r.seminarId); // stay on the same page/tab; the list re-renders in place
}

// Staff fix a participant's roles (a coach can also be a judge). The main
// role decides the price: it stays the same if still ticked, else the first
// ticked in the order coach → athlete → judge.
const EDITABLE_ROLES: SeminarParticipantRole[] = ["COACH", "ATHLETE", "SEMINAR_JUDGE"];
export async function setRegistrationRoles(formData: FormData) {
  const id = str(formData, "id");
  const picked = EDITABLE_ROLES.filter((r) => formData.getAll("roles").includes(r));
  const r0 = await db.seminarRegistration.findUniqueOrThrow({ where: { id }, select: { seminarId: true, role: true } });
  const { user } = await requireSeminarAccess(r0.seminarId);
  if (!picked.length || r0.role === "JUDGE") return;
  const role = picked.includes(r0.role) ? r0.role : picked[0];
  const r = await db.seminarRegistration.update({
    where: { id },
    data: { role, extraRoles: picked.filter((x) => x !== role) },
  });
  await audit(user.id, "SEMINAR_REG_ROLES", r.seminarId, `${r.fullName}: ${picked.join(", ")}`);
  refresh(r.seminarId);
}

export async function deleteRegistration(formData: FormData) {
  const id = str(formData, "id");
  const r0 = await db.seminarRegistration.findUnique({ where: { id }, select: { seminarId: true, fullName: true } });
  if (!r0) return;
  const { user } = await requireSeminarAccess(r0.seminarId);
  await db.seminarRegistration.delete({ where: { id } });
  await audit(user.id, "SEMINAR_REG_DELETE", r0.seminarId, r0.fullName);
  refresh(r0.seminarId);
}

export async function deleteRequest(formData: FormData) {
  const id = str(formData, "id");
  const r0 = await db.seminarIndividualRequest.findUnique({ where: { id }, select: { seminarId: true, fullName: true } });
  if (!r0) return;
  const { user } = await requireSeminarAccess(r0.seminarId);
  await db.seminarIndividualRequest.delete({ where: { id } });
  await audit(user.id, "SEMINAR_REQUEST_DELETE", r0.seminarId, r0.fullName ?? "");
  refresh(r0.seminarId);
  redirect(`/portal/seminars/${r0.seminarId}?tab=requests&ok=saved`);
}

export async function generateSlots(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const seminarId = str(formData, "seminarId");
  const coachId = str(formData, "coachId");
  const day = str(formData, "day");
  const from = str(formData, "from");
  const to = str(formData, "to");
  const minutes = Math.min(180, Math.max(10, parseInt(str(formData, "minutes"), 10) || 45));
  const gap = Math.min(60, Math.max(0, parseInt(str(formData, "gap"), 10) || 0));
  const start = parseTbilisi(`${day}T${from}`);
  const end = parseTbilisi(`${day}T${to}`);
  if (!coachId || !start || !end || end <= start) redirect(`/portal/seminars/${seminarId}?tab=slots&error=slots#slots`);
  const rows: { seminarId: string; coachId: string; startsAt: Date; endsAt: Date; room: string | null }[] = [];
  for (let t = start.getTime(); t + minutes * 60_000 <= end.getTime(); t += (minutes + gap) * 60_000) {
    rows.push({ seminarId, coachId, startsAt: new Date(t), endsAt: new Date(t + minutes * 60_000), room: opt(formData, "room") });
  }
  if (rows.length === 0 || rows.length > 40) redirect(`/portal/seminars/${seminarId}?tab=slots&error=slots#slots`);
  await db.seminarSlot.createMany({ data: rows });
  await audit(user.id, "SEMINAR_SLOTS_ADD", seminarId, `${rows.length} slots`);
  refresh(seminarId);
  redirect(`/portal/seminars/${seminarId}?tab=slots&ok=slots#slots`);
}

export async function deleteSlot(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const x = await db.seminarSlot.delete({ where: { id } });
  await audit(user.id, "SEMINAR_SLOT_DELETE", x.seminarId, x.fullName ?? "free slot");
  refresh(x.seminarId);
  redirect(`/portal/seminars/${x.seminarId}?tab=slots&ok=deleted#slots`);
}

// Cancel a booking but keep the slot (it becomes free again).
export async function freeSlot(formData: FormData) {
  const user = await requireCapability("SEMINAR_MANAGE");
  const id = str(formData, "id");
  const x = await db.seminarSlot.update({
    where: { id },
    data: { bookedAt: null, fullName: null, clubName: null, phone: null, partnerName: null, discipline: null, note: null },
  });
  await audit(user.id, "SEMINAR_SLOT_FREE", x.seminarId, id);
  refresh(x.seminarId);
  redirect(`/portal/seminars/${x.seminarId}?tab=slots&ok=saved#slots`);
}

// Organizer / staff processes a private-lesson request: number of lessons, and for every lesson a
// time, a lecturer and a hall; plus status and a note. Scheduling e-mails the participant their table.
export async function scheduleRequest(formData: FormData) {
  const id = str(formData, "id");
  const status = str(formData, "status") as SeminarRequestStatus;
  const r0 = await db.seminarIndividualRequest.findUniqueOrThrow({ where: { id } });
  const { user } = await requireSeminarAccess(r0.seminarId);
  const n = Math.min(20, Math.max(1, parseInt(str(formData, "lessons"), 10) || 1));
  const [coaches, halls] = await Promise.all([
    db.seminarCoach.findMany({ where: { seminarId: r0.seminarId }, select: { id: true } }),
    db.seminarHall.findMany({ where: { seminarId: r0.seminarId }, select: { id: true } }),
  ]);
  const coachIds = new Set(coaches.map((c) => c.id));
  const hallIds = new Set(halls.map((h) => h.id));
  const times: LessonTime[] = [];
  for (let i = 0; i < n; i++) {
    const a = parseTbilisi(str(formData, `ls_${i}`));
    const b = parseTbilisi(str(formData, `le_${i}`));
    const c = str(formData, `lc_${i}`);
    const h = str(formData, `lh_${i}`);
    if (a && b && b > a) times.push({ startsAt: a, endsAt: b, coachId: coachIds.has(c) ? c : null, hallId: hallIds.has(h) ? h : null });
  }
  times.sort((x, y) => x.startsAt.getTime() - y.startsAt.getTime());
  if (status === "SCHEDULED" && times.length !== n) redirect(`/portal/seminars/${r0.seminarId}?tab=requests&error=slot`);
  const scheduled = status === "SCHEDULED";
  const [r] = await db.$transaction([
    db.seminarIndividualRequest.update({
      where: { id },
      data: {
        status,
        lessons: n,
        coachId: times[0]?.coachId ?? null,
        scheduledStart: scheduled ? times[0].startsAt : null,
        scheduledEnd: scheduled ? times[0].endsAt : null,
        adminNote: opt(formData, "adminNote"),
      },
    }),
    db.seminarRequestLesson.deleteMany({ where: { requestId: id } }),
    db.seminarRequestLesson.createMany({ data: times.map((t, i) => ({ requestId: id, ...t, sortOrder: i })) }),
  ]);
  await audit(user.id, "SEMINAR_REQUEST_UPDATE", r.seminarId, `${id}: ${status}`);

  // e-mail the participant when the schedule is new or changed
  const mail = scheduled && !!r.email && scheduleSig(times) !== r0.scheduleSig;
  if (mail) after(() => sendScheduleMail(id).catch((e) => console.error("schedule mail", e)));
  refresh(r.seminarId);
  redirect(`/portal/seminars/${r.seminarId}?tab=requests&ok=${mail ? "mail" : "saved"}`);
}

type LessonTime = SigLesson;

// Builds the participant's table (HTML + PDF attachment) and sends it; records what was sent.
async function sendScheduleMail(requestId: string) {
  const q = await db.seminarIndividualRequest.findUnique({
    where: { id: requestId },
    include: { coach: true, lessonSlots: { include: { coach: true, hall: true }, orderBy: { startsAt: "asc" } }, seminar: { include: { sessions: { orderBy: { startsAt: "asc" } } } } },
  });
  if (!q || !q.email || q.status !== "SCHEDULED" || q.lessonSlots.length === 0) return false;
  const price = (l: (typeof q.lessonSlots)[number]) => (l.coach ?? q.coach)?.priceIndividual ?? q.seminar.priceIndividual;
  const total = q.lessonSlots.reduce((n, l) => n + (price(l) ?? 0), 0);
  const amount = q.lessonSlots.some((l) => price(l) != null) ? fmtMoney(total, q.seminar.currencyIndividual ?? q.seminar.currency) : null;
  let attachments: { filename: string; content: Buffer }[] | undefined;
  try {
    const report = await loadReport(q.seminarId);
    if (report) attachments = [{ filename: "individual-lessons.pdf", content: await buildSeminarPdf(report, "request", { requestId }) }];
  } catch (e) {
    console.error("schedule pdf", e);
  }
  const ok = await seminarRequestScheduled(
    q.email,
    q.seminar,
    {
      fullName: q.fullName ?? "",
      clubName: q.clubName,
      partnerName: q.partnerName,
      lessons: q.lessonSlots.map((l) => ({ startsAt: l.startsAt, endsAt: l.endsAt, coach: (l.coach ?? q.coach)?.name ?? null, hall: l.hall?.name ?? null })),
      amount,
      note: q.adminNote,
    },
    attachments,
  );
  if (ok) await db.seminarIndividualRequest.update({ where: { id: requestId }, data: { scheduleSentAt: new Date(), scheduleSig: scheduleSig(q.lessonSlots) } });
  return ok;
}

// "Send again" button on a scheduled request.
export async function resendRequestMail(formData: FormData) {
  const id = str(formData, "id");
  const r0 = await db.seminarIndividualRequest.findUniqueOrThrow({ where: { id }, select: { seminarId: true, email: true, status: true } });
  const { user } = await requireSeminarAccess(r0.seminarId);
  const ok = r0.status === "SCHEDULED" && !!r0.email && (await sendScheduleMail(id));
  await audit(user.id, "SEMINAR_REQUEST_MAIL", r0.seminarId, `${id}: ${ok ? "sent" : "failed"}`);
  refresh(r0.seminarId);
  redirect(`/portal/seminars/${r0.seminarId}?tab=requests&${ok ? "ok=mail" : "error=mail"}`);
}

// E-mails the full individual-lessons table (all participants) to the signed-in staff member.
export async function emailFullSchedule(formData: FormData) {
  const seminarId = str(formData, "seminarId");
  const { user } = await requireSeminarAccess(seminarId);
  const report = await loadReport(seminarId);
  let ok = false;
  if (report && user.email) {
    const pdf = await buildSeminarPdf(report, "slots");
    ok = await seminarScheduleToStaff(user.email, report.seminar.title, [{ filename: "individual-schedule.pdf", content: pdf }]);
  }
  redirect(`/portal/seminars/${seminarId}?tab=requests&${ok ? "ok=mailed" : "error=mail"}`);
}

// ── Calendar (drag & drop) ─────────────────────────────────────

// Keeps a request consistent with its placed lessons: all placed → scheduled, otherwise waiting.
async function syncRequest(requestId: string) {
  const q = await db.seminarIndividualRequest.findUniqueOrThrow({ where: { id: requestId }, include: { lessonSlots: { orderBy: { startsAt: "asc" } } } });
  const placed = q.lessonSlots.length;
  const lessons = Math.max(q.lessons, placed, 1);
  let status = q.status;
  if (status === "PENDING" && placed > 0 && placed >= lessons) status = "SCHEDULED";
  else if (status === "SCHEDULED" && placed < lessons) status = "PENDING";
  const first = q.lessonSlots[0];
  await db.$transaction([
    ...q.lessonSlots.map((l, i) => db.seminarRequestLesson.update({ where: { id: l.id }, data: { sortOrder: i } })),
    db.seminarIndividualRequest.update({
      where: { id: requestId },
      data: {
        lessons,
        status,
        coachId: first?.coachId ?? null,
        scheduledStart: status === "SCHEDULED" && first ? first.startsAt : null,
        scheduledEnd: status === "SCHEDULED" && first ? first.endsAt : null,
      },
    }),
  ]);
  return q.seminarId;
}

export type CalResult = { ok: boolean; id?: string; error?: string };

// Place a lesson on the calendar (new or moved): day "YYYY-MM-DD", start = minutes after midnight (Tbilisi).
export async function calPlace(input: { requestId: string; lessonId: string | null; day: string; start: number; dur: number; coachId: string | null; hallId: string | null }): Promise<CalResult> {
  const q = await db.seminarIndividualRequest.findUnique({ where: { id: input.requestId }, include: { _count: { select: { lessonSlots: true } } } });
  if (!q) return { ok: false, error: "not_found" };
  const { user } = await requireSeminarAccess(q.seminarId);
  const start = Math.round(input.start), dur = Math.round(input.dur);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day) || !(start >= 0 && start < 1440) || !(dur >= 15 && dur <= 240)) return { ok: false, error: "bad_input" };
  const startsAt = parseTbilisi(`${input.day}T${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`);
  if (!startsAt) return { ok: false, error: "bad_input" };
  const endsAt = new Date(startsAt.getTime() + dur * 60_000);
  const [coach, hall] = await Promise.all([
    input.coachId ? db.seminarCoach.findFirst({ where: { id: input.coachId, seminarId: q.seminarId }, select: { id: true } }) : null,
    input.hallId ? db.seminarHall.findFirst({ where: { id: input.hallId, seminarId: q.seminarId }, select: { id: true } }) : null,
  ]);
  let id = input.lessonId;
  if (id) {
    const own = await db.seminarRequestLesson.findFirst({ where: { id, requestId: q.id }, select: { id: true } });
    if (!own) return { ok: false, error: "not_found" };
    await db.seminarRequestLesson.update({ where: { id }, data: { startsAt, endsAt, coachId: coach?.id ?? null, hallId: hall?.id ?? null } });
  } else {
    const row = await db.seminarRequestLesson.create({ data: { requestId: q.id, startsAt, endsAt, coachId: coach?.id ?? null, hallId: hall?.id ?? null, sortOrder: q._count.lessonSlots } });
    id = row.id;
  }
  const seminarId = await syncRequest(q.id);
  await audit(user.id, "SEMINAR_CALENDAR_PLACE", seminarId, `${q.id}: ${input.day} ${start}`);
  refresh(seminarId);
  return { ok: true, id };
}

// Take a lesson off the calendar (it goes back to the unscheduled list).
export async function calUnplace(lessonId: string): Promise<CalResult> {
  const l = await db.seminarRequestLesson.findUnique({ where: { id: lessonId }, include: { request: { select: { id: true, seminarId: true } } } });
  if (!l) return { ok: false, error: "not_found" };
  const { user } = await requireSeminarAccess(l.request.seminarId);
  await db.seminarRequestLesson.delete({ where: { id: lessonId } });
  const seminarId = await syncRequest(l.request.id);
  await audit(user.id, "SEMINAR_CALENDAR_UNPLACE", seminarId, l.request.id);
  refresh(seminarId);
  return { ok: true };
}

// "Send e-mails": everyone whose lessons are all placed and whose schedule changed since the last e-mail.
export async function calSendMails(seminarId: string): Promise<{ ok: boolean; count: number }> {
  const { user } = await requireSeminarAccess(seminarId);
  const list = await db.seminarIndividualRequest.findMany({
    where: { seminarId, status: "SCHEDULED", email: { not: null } },
    include: { lessonSlots: true },
  });
  const ids = list.filter((q) => q.lessonSlots.length > 0 && scheduleSig(q.lessonSlots) !== q.scheduleSig).map((q) => q.id);
  after(async () => {
    for (const id of ids) await sendScheduleMail(id).catch((e) => console.error("schedule mail", e));
  });
  await audit(user.id, "SEMINAR_CALENDAR_MAILS", seminarId, `${ids.length}`);
  refresh(seminarId);
  return { ok: true, count: ids.length };
}

// Organizer adds an individual-lessons participant by hand (name, optional partner/coach/contact).
export async function calAddRequest(input: {
  seminarId: string; fullName: string; partnerName?: string; clubName?: string; coachId?: string | null; lessons?: number; phone?: string; email?: string;
}): Promise<CalResult> {
  const { user } = await requireSeminarAccess(input.seminarId);
  const fullName = input.fullName.trim().slice(0, 120);
  if (!fullName) return { ok: false, error: "fields" };
  const coach = input.coachId ? await db.seminarCoach.findFirst({ where: { id: input.coachId, seminarId: input.seminarId }, select: { id: true } }) : null;
  const email = input.email?.trim().toLowerCase() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "email" };
  const r = await db.seminarIndividualRequest.create({
    data: {
      seminarId: input.seminarId, fullName, partnerName: input.partnerName?.trim().slice(0, 120) || null, clubName: input.clubName?.trim().slice(0, 120) || null,
      coachId: coach?.id ?? null, lessons: Math.min(20, Math.max(1, Math.round(input.lessons ?? 1) || 1)), contactPhone: input.phone?.trim().slice(0, 40) || null, email,
      status: "PENDING", adminNote: "დაემატა ხელით",
    },
  });
  await audit(user.id, "SEMINAR_REQUEST_ADD", input.seminarId, `${r.id}: ${fullName}`);
  refresh(input.seminarId);
  return { ok: true, id: r.id };
}

// ── Halls ──
export async function addHall(formData: FormData) {
  const seminarId = str(formData, "seminarId");
  const { user } = await requireSeminarAccess(seminarId);
  const name = str(formData, "name").slice(0, 60);
  if (!name) redirect(`/portal/seminars/${seminarId}?tab=calendar&error=fields#halls`);
  const count = await db.seminarHall.count({ where: { seminarId } });
  await db.seminarHall.create({ data: { seminarId, name, note: opt(formData, "note")?.slice(0, 80) ?? null, sortOrder: count } });
  await audit(user.id, "SEMINAR_HALL_ADD", seminarId, name);
  refresh(seminarId);
  redirect(`/portal/seminars/${seminarId}?tab=calendar&ok=saved#halls`);
}

export async function deleteHall(formData: FormData) {
  const id = str(formData, "id");
  const h = await db.seminarHall.findUniqueOrThrow({ where: { id } });
  const { user } = await requireSeminarAccess(h.seminarId);
  await db.seminarHall.delete({ where: { id } });
  await audit(user.id, "SEMINAR_HALL_DELETE", h.seminarId, h.name);
  refresh(h.seminarId);
  redirect(`/portal/seminars/${h.seminarId}?tab=calendar&ok=deleted#halls`);
}

// Change how many private lessons a request has (never below the number already placed).
export async function calSetLessons(requestId: string, lessons: number): Promise<CalResult> {
  const q = await db.seminarIndividualRequest.findUnique({ where: { id: requestId }, include: { _count: { select: { lessonSlots: true } } } });
  if (!q) return { ok: false, error: "not_found" };
  const { user } = await requireSeminarAccess(q.seminarId);
  const n = Math.min(20, Math.max(1, q._count.lessonSlots, Math.round(lessons) || 1));
  await db.seminarIndividualRequest.update({ where: { id: requestId }, data: { lessons: n } });
  const seminarId = await syncRequest(requestId);
  await audit(user.id, "SEMINAR_REQUEST_LESSONS", seminarId, `${requestId}: ${n}`);
  refresh(seminarId);
  return { ok: true };
}

// ── Programme sessions & exams from the calendar (JSON results, saved instantly) ──
export async function sessSave(input: {
  id: string | null;
  seminarId: string;
  kind: string;
  title: string;
  coachId: string | null;
  coach2Id?: string | null;
  room: string;
  day: string;
  start: number;
  dur: number;
}): Promise<CalResult> {
  const { user } = await requireSeminarAccess(input.seminarId);
  const start = Math.round(input.start), dur = Math.round(input.dur);
  const title = input.title.trim().slice(0, 120);
  if (!title || !["GROUP_MASTERCLASS", "JUDGES_SEMINAR", "QUALIFICATION_EXAM"].includes(input.kind) || !/^\d{4}-\d{2}-\d{2}$/.test(input.day) || !(start >= 0 && start < 1440) || !(dur >= 15 && dur <= 600)) return { ok: false, error: "bad_input" };
  const startsAt = parseTbilisi(`${input.day}T${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`);
  if (!startsAt) return { ok: false, error: "bad_input" };
  const endsAt = new Date(startsAt.getTime() + dur * 60_000);
  const coach = input.coachId ? await db.seminarCoach.findFirst({ where: { id: input.coachId, seminarId: input.seminarId }, select: { id: true } }) : null;
  const coach2 = input.coach2Id && input.coach2Id !== coach?.id ? await db.seminarCoach.findFirst({ where: { id: input.coach2Id, seminarId: input.seminarId }, select: { id: true } }) : null;
  const data = { kind: input.kind as SeminarSessionKind, title, coachId: coach?.id ?? null, coach2Id: coach2?.id ?? null, room: input.room.trim().slice(0, 60) || null, startsAt, endsAt };
  let id = input.id;
  if (id) {
    const own = await db.seminarSession.findFirst({ where: { id, seminarId: input.seminarId }, select: { id: true } });
    if (!own) return { ok: false, error: "not_found" };
    await db.seminarSession.update({ where: { id }, data });
  } else {
    id = (await db.seminarSession.create({ data: { ...data, seminarId: input.seminarId } })).id;
  }
  await audit(user.id, "SEMINAR_SESSION_SAVE", input.seminarId, title);
  refresh(input.seminarId);
  return { ok: true, id };
}

export async function sessRemove(id: string): Promise<CalResult> {
  const s0 = await db.seminarSession.findUnique({ where: { id } });
  if (!s0) return { ok: false, error: "not_found" };
  const { user } = await requireSeminarAccess(s0.seminarId);
  await db.seminarSession.delete({ where: { id } });
  await audit(user.id, "SEMINAR_SESSION_DELETE", s0.seminarId, s0.title);
  refresh(s0.seminarId);
  return { ok: true };
}

// ── Halls from the calendar (JSON) ──
export async function hallAddJson(seminarId: string, name: string): Promise<CalResult> {
  const { user } = await requireSeminarAccess(seminarId);
  const n = name.trim().slice(0, 60);
  if (!n) return { ok: false, error: "bad_input" };
  const count = await db.seminarHall.count({ where: { seminarId } });
  const h = await db.seminarHall.create({ data: { seminarId, name: n, sortOrder: count } });
  await audit(user.id, "SEMINAR_HALL_ADD", seminarId, n);
  refresh(seminarId);
  return { ok: true, id: h.id };
}

export async function hallRemoveJson(id: string): Promise<CalResult> {
  const h = await db.seminarHall.findUnique({ where: { id } });
  if (!h) return { ok: false, error: "not_found" };
  const { user } = await requireSeminarAccess(h.seminarId);
  await db.seminarHall.delete({ where: { id } });
  await audit(user.id, "SEMINAR_HALL_DELETE", h.seminarId, h.name);
  refresh(h.seminarId);
  return { ok: true };
}

// Staff → participant SMS from the participants list (returns a result, no redirect).
export async function sendParticipantSms(id: string, text: string): Promise<{ ok: boolean; error?: string }> {
  const body = text.trim();
  if (!body) return { ok: false, error: "ჩაწერე ტექსტი." };
  if (body.length > 500) return { ok: false, error: "ტექსტი ძალიან გრძელია (მაქს. 500 სიმბოლო)." };
  const r = await db.seminarRegistration.findUnique({ where: { id }, select: { seminarId: true, fullName: true, phone: true } });
  if (!r) return { ok: false, error: "რეგისტრაცია ვერ მოიძებნა." };
  const { user } = await requireSeminarAccess(r.seminarId);
  if (!smsConfigured()) return { ok: false, error: "SMS სერვისი არ არის ჩართული." };
  const to = r.phone ? normalizeGePhone(r.phone) : null;
  if (!to) return { ok: false, error: "ნომერი არ არის ქართული მობილური (5XX XXX XXX)." };
  // Guard against runaway sending: max 60 SMS per user per hour.
  const recent = await db.auditLog.count({
    where: { userId: user.id, action: "SEMINAR_SMS", createdAt: { gte: new Date(Date.now() - 3600_000) } },
  });
  if (recent >= 60) return { ok: false, error: "ძალიან ბევრი SMS ერთ საათში. სცადე მოგვიანებით." };
  const res = await sendSms(to, body);
  if (!res.ok) return { ok: false, error: res.error };
  await audit(user.id, "SEMINAR_SMS", r.seminarId, `${r.fullName} · ${to}`);
  return { ok: true };
}
