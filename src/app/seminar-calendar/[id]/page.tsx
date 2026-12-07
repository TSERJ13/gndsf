import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadReport } from "@/lib/seminar-report";
import { scheduleUrl } from "@/lib/seminar-share";
import { scheduleSig } from "@/lib/schedule-sig";
import { dayKey, fmtDay, fmtDayShort, requireSeminarAccess, toTbilisiInput } from "@/lib/seminars";
import { calPlace, calSendMails, calSendProgramMails, calSetLessons, calUnplace, hallAddJson, hallRemoveJson, sessRemove, sessSave } from "@/app/portal/seminars/actions";
import CalendarApp from "./CalendarApp";

export const dynamic = "force-dynamic";
export const metadata = { title: "კალენდარი · სემინარი", robots: { index: false, follow: false } };

const PALETTE = ["#7a1620", "#b45309", "#0369a1", "#15803d", "#7c3aed", "#be185d"];
const mins = (d: Date) => { const [h, m] = toTbilisiInput(d).slice(11).split(":").map(Number); return h * 60 + m; };
const dur = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 60000);

export default async function SeminarCalendarPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string; focus?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireSeminarAccess(id);
  const r = await loadReport(id);
  if (!r) notFound();
  const s = r.seminar;
  const sessions = await db.seminarSession.findMany({ where: { seminarId: id }, orderBy: { startsAt: "asc" } });
  const regs = await db.seminarRegistration.findMany({ where: { seminarId: id, status: "CONFIRMED", email: { not: null } }, select: { email: true, role: true } });
  const uniq = (judge: boolean) => new Set(regs.filter((x) => (x.role === "JUDGE") === judge).map((x) => x.email!.trim().toLowerCase())).size;
  const programRecipients = { sem: uniq(false), exam: uniq(true) };

  const days: { key: string; label: string; short: string }[] = [];
  for (let d = new Date(s.startDate.getTime()), n = 0; dayKey(d) <= dayKey(s.endDate) && n < 14; d = new Date(d.getTime() + 86400000), n++) {
    days.push({ key: dayKey(d), label: fmtDay(d), short: fmtDay(d).split(",")[0] });
  }
  const reqs = s.requests.filter((q) => q.status !== "DECLINED" && q.status !== "CANCELLED");
  const pdf = (type: string, extra = "") => `/portal/seminars/${id}/pdf?type=${type}${extra}&inline=1`;
  const judgeCounts = [3, 2, 1].map((cat) => ({ cat, n: s.registrations.filter((x) => x.role === "JUDGE" && x.examCategory === cat && x.status !== "CANCELLED").length }));
  const view = (["sem", "ind", "exam"] as const).find((v) => v === sp.view) ?? (sp.focus ? "ind" : "sem");

  return (
    <CalendarApp
      seminarId={id}
      title={s.title}
      sub={`${s.city} · ${fmtDayShort(s.startDate)} – ${fmtDayShort(s.endDate)}`}
      days={days}
      coaches={s.coaches.map((c, i) => ({ id: c.id, name: c.name, color: PALETTE[i % PALETTE.length] }))}
      halls={s.halls.map((h) => ({ id: h.id, name: h.name }))}
      requests={reqs.map((q) => ({
        id: q.id, name: q.fullName ?? "—", partner: q.partnerName ?? "", club: q.clubName ?? "", lessons: q.lessons, email: !!q.email,
        dirty: q.lessonSlots.length > 0 && scheduleSig(q.lessonSlots) !== q.scheduleSig, pdf: pdf("request", `&rid=${q.id}`),
      }))}
      lessons={reqs.flatMap((q) => q.lessonSlots.map((l) => ({ id: l.id, reqId: q.id, day: dayKey(l.startsAt), start: mins(l.startsAt), dur: dur(l.startsAt, l.endsAt), coachId: l.coachId ?? "", hallId: l.hallId ?? "" })))}
      sessions={sessions.map((x) => ({ id: x.id, kind: x.kind, title: x.title, coachId: x.coachId ?? "", coach2Id: x.coach2Id ?? "", room: x.room ?? "", day: dayKey(x.startsAt), start: mins(x.startsAt), dur: dur(x.startsAt, x.endsAt) }))}
      judgeCounts={judgeCounts}
      initialView={view}
      focusId={sp.focus}
      backUrl={`/portal/seminars/${id}`}
      reqBase={`/portal/seminars/${id}?tab=requests`}
      pdfAll={pdf("slots")}
      publicUrl={scheduleUrl(id)}
      place={calPlace}
      unplace={calUnplace}
      setLessonsCount={calSetLessons}
      sendMails={calSendMails}
      sendProgram={calSendProgramMails}
      programRecipients={programRecipients}
      sessSave={sessSave}
      sessRemove={sessRemove}
      hallAdd={hallAddJson}
      hallRemove={hallRemoveJson}
    />
  );
}
