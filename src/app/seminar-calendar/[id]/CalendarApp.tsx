"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import TimeGrid, { hhmm, type GCol, type GItem, type GridApi } from "./TimeGrid";
import "./cal.css";

export type Coach = { id: string; name: string; color: string };
export type Hall = { id: string; name: string };
export type Lesson = { id: string; reqId: string; day: string; start: number; dur: number; coachId: string; hallId: string };
export type Sess = { id: string; kind: string; title: string; coachId: string; coach2Id: string; room: string; day: string; start: number; dur: number };
export type Req = { id: string; name: string; partner: string; club: string; lessons: number; email: boolean; dirty: boolean; pdf: string };
type R = { ok: boolean; id?: string; error?: string };
type View = "ind" | "sem" | "exam" | "all";

export type Props = {
  seminarId: string; title: string; sub: string;
  days: { key: string; label: string; short: string }[];
  coaches: Coach[]; halls: Hall[]; requests: Req[]; lessons: Lesson[]; sessions: Sess[];
  judgeCounts: { cat: number; n: number }[];
  initialView: View; focusId?: string;
  backUrl: string; reqBase: string; pdfAll: string; publicUrl: string;
  place: (i: { requestId: string; lessonId: string | null; day: string; start: number; dur: number; coachId: string | null; hallId: string | null }) => Promise<R>;
  unplace: (id: string) => Promise<R>;
  setLessonsCount: (id: string, n: number) => Promise<R>;
  sendMails: (seminarId: string) => Promise<{ ok: boolean; count: number }>;
  sendProgram: (seminarId: string, kind: "sem" | "exam") => Promise<{ ok: boolean; count: number }>;
  programRecipients: { sem: number; exam: number };
  sessSave: (i: { id: string | null; seminarId: string; kind: string; title: string; coachId: string | null; coach2Id: string | null; room: string; day: string; start: number; dur: number }) => Promise<R>;
  sessRemove: (id: string) => Promise<R>;
  hallAdd: (seminarId: string, name: string) => Promise<R>;
  hallRemove: (id: string) => Promise<R>;
};

const KINDS: Record<string, string> = { GROUP_MASTERCLASS: "სემინარი", JUDGES_SEMINAR: "მსაჯთა სემინარი", QUALIFICATION_EXAM: "საკვალიფიკაციო გამოცდა" };
const EXAM_COLOR = "#b45309", NEUTRAL = "#6b7280", IND_DUR = 45;
const VIEWS: [View, string][] = [["sem", "სემინარები"], ["ind", "ინდივიდუალურები"], ["exam", "სამსაჯო გამოცდა"]];
const toMin = (v: string) => { const [h, m] = v.split(":").map(Number); return (h || 0) * 60 + (m || 0); };
let seq = 0; const tmp = () => `tmp${Date.now()}_${seq++}`;

export default function CalendarApp(p: Props) {
  const [view, setView] = useState<View>(p.initialView);
  const [day, setDay] = useState(() => p.lessons.filter((l) => l.reqId === p.focusId).map((l) => l.day).sort()[0] ?? p.days[0]?.key ?? "");
  const [lessons, setLessons] = useState(p.lessons);
  const [sessions, setSessions] = useState(p.sessions);
  const [reqs, setReqs] = useState(p.requests);
  const [halls, setHalls] = useState(p.halls);
  const [settings, setSettings] = useState(false);
  const [addingHall, setAddingHall] = useState(false);
  const [newHall, setNewHall] = useState("");
  const [copied, setCopied] = useState(false);
  const by = "coach" as "coach" | "hall"; // columns are always lecturers; the hall is picked from the toolbar
  const [hallSel, setHallSel] = useState("");
  const [rail, setRail] = useState(true);
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState<string | null>(p.focusId ?? null);
  const [sel, setSel] = useState<string | null>(null);
  const [hi, setHi] = useState<string | null>(null);
  const [show, setShow] = useState<Set<string>>(new Set(["ind", "sem", "exam"]));
  const [pop, setPop] = useState<{ kind: "lesson" | "sess"; id: string; x: number; y: number } | null>(null);
  const [dirty, setDirty] = useState<Set<string>>(() => new Set(p.requests.filter((r) => r.dirty).map((r) => r.id)));
  const [modal, setModal] = useState(false);
  const [progModal, setProgModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [pending, setPending] = useState(0);
  const [saved, setSaved] = useState(true);
  const [menu, setMenu] = useState(false);
  const [printScope, setPrintScope] = useState<string | null>(null);
  const [printMode, setPrintMode] = useState<"cal" | "list">("cal");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const api = useRef<GridApi | null>(null);
  const inflight = useRef<Set<Promise<unknown>>>(new Set());
  const note = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2400); };

  const track = useCallback(<T,>(pr: Promise<T>) => {
    inflight.current.add(pr); setPending((n) => n + 1); setSaved(false);
    const done = () => { inflight.current.delete(pr); setPending((n) => n - 1); setSaved(true); };
    pr.then(done, done); return pr;
  }, []);
  const saveNow = async () => { await Promise.allSettled([...inflight.current]); note("ყველაფერი შენახულია ✓"); };

  const coachById = useMemo(() => new Map(p.coaches.map((c) => [c.id, c])), [p.coaches]);
  const hallById = useMemo(() => new Map(halls.map((h) => [h.id, h])), [halls]);
  const reqById = useMemo(() => new Map(reqs.map((r) => [r.id, r])), [reqs]);
  const placed = (rid: string) => lessons.filter((l) => l.reqId === rid).length;
  const last = (id: string) => coachById.get(id)?.name.split(" ").slice(-1)[0] ?? "";
  const full = (r?: Req) => (r ? (r.partner ? `${r.name} / ${r.partner}` : r.name) : "");

  // ── time range & conflicts ──────────────────────────────────
  const startMin = useMemo(() => Math.min(9 * 60, ...lessons.map((l) => Math.floor(l.start / 60) * 60), ...sessions.map((s) => Math.floor(s.start / 60) * 60)), [lessons, sessions]);
  const endMin = useMemo(() => Math.max(21 * 60, ...lessons.map((l) => Math.ceil((l.start + l.dur) / 60) * 60), ...sessions.map((s) => Math.ceil((s.start + s.dur) / 60) * 60)), [lessons, sessions]);
  type Ev = { id: string; reqId?: string; coachId: string; room: string; day: string; start: number; dur: number };
  const events = useMemo<Ev[]>(() => [
    ...lessons.map((l) => ({ id: l.id, reqId: l.reqId, coachId: l.coachId, room: halls.find((h) => h.id === l.hallId)?.name ?? "", day: l.day, start: l.start, dur: l.dur })),
    ...sessions.map((s) => ({ id: s.id, coachId: s.coachId, room: s.room, day: s.day, start: s.start, dur: s.dur })),
    ...sessions.filter((s) => s.coach2Id).map((s) => ({ id: `${s.id}~2`, coachId: s.coach2Id, room: s.room, day: s.day, start: s.start, dur: s.dur })),
  ], [lessons, sessions, halls]);
  const clash = useCallback((a: Ev, all: Ev[]) => all.some((o) => o.id.split("~")[0] !== a.id.split("~")[0] && o.day === a.day && o.start < a.start + a.dur && a.start < o.start + o.dur && ((a.reqId && o.reqId === a.reqId) || (a.coachId && o.coachId === a.coachId) || (a.room && o.room === a.room))), []);
  const labelOf = useCallback((id: string) => {
    const base = id.split("~")[0];
    const l = lessons.find((x) => x.id === base);
    if (l) return full(reqById.get(l.reqId)) || "ინდივიდუალური";
    return sessions.find((x) => x.id === base)?.title ?? "";
  }, [lessons, sessions, reqById]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  // why[id] = list of human-readable reasons
  const why = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const a of events) for (const o of events) {
      if (a.id.split("~")[0] === o.id.split("~")[0] || a.day !== o.day || !(o.start < a.start + a.dur && a.start < o.start + o.dur)) continue;
      const when = `${labelOf(o.id)} ${t(o.start)}–${t(o.start + o.dur)}`;
      const add = (txt: string) => m.set(a.id, [...(m.get(a.id) ?? []), txt]);
      if (a.reqId && o.reqId === a.reqId) add(`წყვილი ამავე დროს სხვაგან არის: ${when}`);
      else if (a.coachId && o.coachId === a.coachId) add(`${last(a.coachId)} ამავე დროს დაკავებულია: ${when}`);
      else if (a.room && o.room === a.room) add(`დარბაზი „${a.room}“ დაკავებულია: ${when}`);
    }
    return m;
  }, [events, labelOf]); // eslint-disable-line react-hooks/exhaustive-deps
  const bad = useMemo(() => new Set(why.keys()), [why]);
  const [showWhy, setShowWhy] = useState(false);

  // ── persistence helpers ─────────────────────────────────────
  const saveLesson = (l: Lesson, before: Lesson | null) => {
    setDirty((d) => new Set(d).add(l.reqId));
    return track(p.place({ requestId: l.reqId, lessonId: l.id.startsWith("tmp") ? null : l.id, day: l.day, start: l.start, dur: l.dur, coachId: l.coachId || null, hallId: l.hallId || null })).then((r) => {
      if (r.ok && r.id) setLessons((a) => a.map((x) => (x.id === l.id ? { ...x, id: r.id! } : x)));
      else { setLessons((a) => (before ? a.map((x) => (x.id === l.id ? before : x)) : a.filter((x) => x.id !== l.id))); note("ვერ შეინახა"); }
    });
  };
  const saveSess = (s: Sess, before: Sess | null) =>
    track(p.sessSave({ id: s.id.startsWith("tmp") ? null : s.id, seminarId: p.seminarId, kind: s.kind, title: s.title, coachId: s.coachId || null, coach2Id: s.coach2Id || null, room: s.room, day: s.day, start: s.start, dur: s.dur })).then((r) => {
      if (r.ok && r.id) { setSessions((a) => a.map((x) => (x.id === s.id ? { ...x, id: r.id! } : x))); setPop((pp) => (pp && pp.id === s.id ? { ...pp, id: r.id! } : pp)); }
      else { setSessions((a) => (before ? a.map((x) => (x.id === s.id ? before : x)) : a.filter((x) => x.id !== s.id))); note("ვერ შეინახა"); }
    });
  const patchLesson = (l: Lesson, ch: Partial<Lesson>) => { const n = { ...l, ...ch }; setLessons((a) => a.map((x) => (x.id === l.id ? n : x))); void saveLesson(n, l); };
  const patchSess = (s: Sess, ch: Partial<Sess>) => { const n = { ...s, ...ch }; setSessions((a) => a.map((x) => (x.id === s.id ? n : x))); void saveSess(n, s); };
  const removeLesson = (l: Lesson) => { setPop(null); setLessons((a) => a.filter((x) => x.id !== l.id)); setDirty((d) => new Set(d).add(l.reqId)); if (!l.id.startsWith("tmp")) void track(p.unplace(l.id)).then((r) => { if (!r.ok) { setLessons((a) => [...a, l]); note("ვერ წაიშალა"); } }); };
  const removeSess = (s: Sess) => { setPop(null); setSessions((a) => a.filter((x) => x.id !== s.id)); if (!s.id.startsWith("tmp")) void track(p.sessRemove(s.id)).then((r) => { if (!r.ok) { setSessions((a) => [...a, s]); note("ვერ წაიშალა"); } }); };

  // ── grid model for the active view ─────────────────────────
  const hasNoCoach = (view === "sem" || view === "all") && sessions.some((s) => s.day === day && !s.coachId && (view === "all" || s.kind !== "QUALIFICATION_EXAM"));
  const coachCols: GCol[] = [...p.coaches.map((c) => ({ key: c.id, name: c.name, color: c.color })), ...(hasNoCoach || view === "sem" ? [{ key: "", name: "ლექტორი არ არის", sub: "აქ დადებული ბლოკი ჯერ არავის ეკუთვნის", color: NEUTRAL }] : [])];
  const hallCols: GCol[] = [...halls.map((h) => ({ key: h.id, name: h.name, color: "#7a1620" }))];
  const roomCols: GCol[] = [...halls.map((h) => ({ key: h.name, name: h.name, color: EXAM_COLOR })), { key: "", name: "დარბაზი მიუთითებელია", color: NEUTRAL }];
  const baseCols = view === "exam" ? roomCols : view === "ind" && by === "hall" ? hallCols : coachCols;
  const withMissing = (cs: GCol[], its: GItem[]) => [...cs, ...[...new Set(its.map((i) => i.colKey))].filter((k) => !cs.some((c) => c.key === k)).map((k) => ({ key: k, name: k || "მითითების გარეშე", color: NEUTRAL }))];

  const items: GItem[] = [];
  if (view === "ind" || (view === "all" && show.has("ind"))) {
    for (const l of lessons.filter((x) => x.day === day && (!hallSel || x.hallId === hallSel))) {
      const r = reqById.get(l.reqId);
      items.push({ id: l.id, colKey: view === "ind" && by === "hall" ? l.hallId : l.coachId, start: l.start, dur: l.dur, color: coachById.get(l.coachId)?.color ?? "#7a1620", variant: "ind",
        lines: [r?.name ?? "", ...(r?.partner ? [r.partner] : [])], sub: r?.club, meta: view === "ind" && by === "hall" ? (last(l.coachId) || "ლექტორი არ არის") : (hallById.get(l.hallId)?.name ?? ""),
        bad: bad.has(l.id), why: why.get(l.id)?.[0], dim: !!focus && focus !== l.reqId, foc: focus === l.reqId });
    }
  }
  for (const s of sessions.filter((x) => x.day === day && (view === "exam" || !hallSel || x.room === (hallById.get(hallSel)?.name ?? "")))) {
    const isExam = s.kind === "QUALIFICATION_EXAM";
    if (view === "sem" && isExam) continue;
    if (view === "exam" && !isExam) continue;
    if (view === "all" && !show.has(isExam ? "exam" : "sem")) continue;
    const names = [s.coachId, s.coach2Id].filter(Boolean).map((c) => coachById.get(c)?.name).filter(Boolean).join(" · ");
    const base = { start: s.start, dur: s.dur, variant: (isExam ? "exam" : "sem") as "exam" | "sem", lines: [s.title], sub: KINDS[s.kind], meta: [names ? `ლექტორი: ${names}` : "", s.room].filter(Boolean).join(" · ") };
    items.push({ ...base, id: s.id, colKey: view === "exam" ? s.room : s.coachId, color: isExam ? EXAM_COLOR : coachById.get(s.coachId)?.color ?? NEUTRAL, bad: bad.has(s.id), why: why.get(s.id)?.[0] });
    if (s.coach2Id && view !== "exam") items.push({ ...base, id: `${s.id}~2`, colKey: s.coach2Id, color: isExam ? EXAM_COLOR : coachById.get(s.coach2Id)?.color ?? NEUTRAL, bad: bad.has(`${s.id}~2`), why: why.get(`${s.id}~2`)?.[0] });
  }

  if (hi) for (const it of items) { const hit = it.id.split("~")[0] === hi; it.foc = hit; it.dim = !hit; }
  useEffect(() => { if (!hi) return; document.querySelector(`[data-id="${hi}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [hi]);
  const cols = withMissing(baseCols, items);

  // ── grid callbacks ──────────────────────────────────────────
  const check = useCallback<React.ComponentProps<typeof TimeGrid>["check"]>(({ id, colKey, start, dur, payload }) => {
    const pl = payload as { type?: string; reqId?: string } | undefined;
    const lesson = id ? lessons.find((l) => l.id === id) : null, sess = id ? sessions.find((s) => s.id === id.replace("~2", "")) : null;
    let ev: Ev;
    if (lesson) ev = { id: lesson.id, reqId: lesson.reqId, coachId: view === "ind" && by === "hall" ? lesson.coachId : colKey, room: view === "ind" && by === "hall" ? hallById.get(colKey)?.name ?? "" : hallById.get(lesson.hallId)?.name ?? "", day, start, dur };
    else if (sess) ev = { id: id!, coachId: view === "exam" ? sess.coachId : colKey, room: view === "exam" ? colKey : sess.room, day, start, dur };
    else if (pl?.type === "req") ev = { id: "new", reqId: pl.reqId, coachId: by === "hall" ? "" : colKey, room: by === "hall" ? hallById.get(colKey)?.name ?? "" : hallById.get(hallSel)?.name ?? "", day, start, dur };
    else ev = { id: "new", coachId: view === "exam" ? "" : colKey, room: view === "exam" ? colKey : "", day, start, dur };
    return clash(ev, events);
  }, [lessons, sessions, events, view, by, day, hallById, hallSel, clash]);

  const onMove = (id: string, colKey: string, start: number) => {
    const l = lessons.find((x) => x.id === id);
    if (l) { const ch: Partial<Lesson> = view === "ind" && by === "hall" ? { hallId: colKey, start, day } : { coachId: colKey, start, day }; patchLesson(l, ch); return; }
    const s2 = id.endsWith("~2");
    const s = sessions.find((x) => x.id === id.replace("~2", ""));
    if (s) patchSess(s, view === "exam" ? { room: colKey, start, day } : s2 ? { coach2Id: colKey, start, day } : { coachId: colKey, start, day });
  };
  const onResize = (id: string, dur: number) => {
    const l = lessons.find((x) => x.id === id); if (l) return patchLesson(l, { dur });
    const s = sessions.find((x) => x.id === id.replace("~2", "")); if (s) patchSess(s, { dur });
  };
  const newSess = (kind: string, title: string, colKey: string, start: number, dur: number) => {
    const exam = kind === "QUALIFICATION_EXAM";
    const s: Sess = { id: tmp(), kind, title, coachId: exam ? "" : colKey, coach2Id: "", room: exam ? colKey : hallById.get(hallSel)?.name ?? "", day, start, dur };
    setSessions((a) => [...a, s]); void saveSess(s, null);
    return s;
  };
  const newLesson = (reqId: string, colKey: string, start: number) => {
    const byHall = view === "ind" && by === "hall";
    const l: Lesson = { id: tmp(), reqId, day, start, dur: IND_DUR, coachId: byHall ? "" : colKey, hallId: byHall ? colKey : hallSel };
    setLessons((a) => [...a, l]); void saveLesson(l, null);
    const r = reqById.get(reqId); if (r && placed(reqId) + 1 >= r.lessons) setSel(null);
  };
  const onDropNew = (payload: unknown, colKey: string, start: number) => {
    const pl = payload as { type: string; reqId?: string; kind?: string; title?: string; dur?: number };
    if (pl.type === "req" && pl.reqId) newLesson(pl.reqId, colKey, start);
    else if (pl.type === "blk" && pl.kind) { const s = newSess(pl.kind, pl.title ?? KINDS[pl.kind], colKey, start, pl.dur ?? 60); setPop({ kind: "sess", id: s.id, x: window.innerWidth / 2 - 150, y: 160 }); }
  };
  const onCreate = (colKey: string, start: number, dur: number) => {
    if (view === "ind") { if (sel) newLesson(sel, colKey, start); return; }
    const kind = view === "exam" ? "QUALIFICATION_EXAM" : "GROUP_MASTERCLASS";
    const s = newSess(kind, KINDS[kind], colKey, start, dur || 60);
    setPop({ kind: "sess", id: s.id, x: window.innerWidth / 2 - 150, y: 160 });
  };
  useEffect(() => { if (!pop) setHi(null); }, [pop]);
  const onOpen = (id: string, x: number, y: number) => {
    setHi(id.split("~")[0]);
    if (lessons.some((l) => l.id === id)) setPop({ kind: "lesson", id, x, y }); else setPop({ kind: "sess", id: id.replace("~2", ""), x, y });
  };

  // ── stats / mail ────────────────────────────────────────────
  const total = reqs.reduce((n, r) => n + r.lessons, 0);
  const mailList = reqs.filter((r) => r.email && placed(r.id) >= r.lessons && placed(r.id) > 0 && dirty.has(r.id));
  const noMail = reqs.filter((r) => !r.email && placed(r.id) >= r.lessons && placed(r.id) > 0);
  const send = async () => { setBusy(true); await saveNow(); const r = await p.sendMails(p.seminarId); setBusy(false); setModal(false); setDirty(new Set()); note(r.count ? `იგზავნება ${r.count} წერილი` : "გასაგზავნი წერილი არ არის"); };
  const sendProg = async () => { setBusy(true); await saveNow(); const r = await p.sendProgram(p.seminarId, view === "exam" ? "exam" : "sem"); setBusy(false); setProgModal(false); note(r.count ? `იგზავნება ${r.count} წერილი` : "მიმღები არ არის"); };
  const setCount = async (r: Req, n: number) => { const v = Math.min(20, Math.max(1, placed(r.id), n)); if (v === r.lessons) return; setReqs((a) => a.map((x) => (x.id === r.id ? { ...x, lessons: v } : x))); const res = await track(p.setLessonsCount(r.id, v)); if (!res.ok) { setReqs((a) => a.map((x) => (x.id === r.id ? r : x))); note("ვერ შეინახა"); } };

  // ── print (calendar style) ──────────────────────────────────
  const doPrint = (scope: string, mode: "cal" | "list" = "cal") => { setMenu(false); setPrintMode(mode); setPrintScope(scope); setTimeout(() => { window.print(); setPrintScope(null); }, 120); };
  const colsFor = (dk: string): GCol[] => (view === "exam" ? roomCols : view === "ind" && by === "hall" ? hallCols : coachCols).filter((c) => c.key !== "" || events.some((e) => e.day === dk));
  const itemsFor = (dk: string): GItem[] => {
    const out: GItem[] = [];
    if (view === "ind" || (view === "all" && show.has("ind"))) for (const l of lessons.filter((x) => x.day === dk)) { const r = reqById.get(l.reqId); out.push({ id: l.id, colKey: view === "ind" && by === "hall" ? l.hallId : l.coachId, start: l.start, dur: l.dur, color: coachById.get(l.coachId)?.color ?? "#7a1620", variant: "ind", lines: [r?.name ?? "", ...(r?.partner ? [r.partner] : [])], sub: r?.club, meta: hallById.get(l.hallId)?.name }); }
    for (const s of sessions.filter((x) => x.day === dk)) { const ex = s.kind === "QUALIFICATION_EXAM"; if ((view === "sem" && ex) || (view === "exam" && !ex) || (view === "all" && !show.has(ex ? "exam" : "sem")) || view === "ind") continue; out.push({ id: s.id, colKey: view === "exam" ? s.room : s.coachId, start: s.start, dur: s.dur, color: ex ? EXAM_COLOR : coachById.get(s.coachId)?.color ?? NEUTRAL, variant: ex ? "exam" : "sem", lines: [s.title], sub: KINDS[s.kind], meta: s.room }); }
    return out;
  };
  const viewName = VIEWS.find(([k]) => k === view)![1];
  const viewTitle = view === "ind" ? "ინდივიდუალურების გრაფიკი" : view === "exam" ? "სამსაჯო გამოცდის გრაფიკი" : "სემინარების გრაფიკი";
  const printDays = printScope === null ? [] : (printScope === "all" ? p.days : p.days.filter((d) => d.key === printScope)).filter((d) => itemsFor(d.key).length > 0);
  const listRows = (dk: string) => {
    const rows: { id: string; start: number; dur: number; title: string; sub: string; who: string; room: string; color: string }[] = [];
    if (view === "ind") for (const l of lessons.filter((x) => x.day === dk)) { const r = reqById.get(l.reqId); rows.push({ id: l.id, start: l.start, dur: l.dur, title: full(r), sub: r?.club ?? "", who: coachById.get(l.coachId)?.name ?? "", room: hallById.get(l.hallId)?.name ?? "", color: coachById.get(l.coachId)?.color ?? "#7a1620" }); }
    else for (const x of sessions.filter((q) => q.day === dk && (view === "exam") === (q.kind === "QUALIFICATION_EXAM"))) rows.push({ id: x.id, start: x.start, dur: x.dur, title: x.title, sub: KINDS[x.kind], who: [x.coachId, x.coach2Id].filter(Boolean).map((c) => coachById.get(c)?.name).filter(Boolean).join(", "), room: x.room, color: coachById.get(x.coachId)?.color ?? NEUTRAL });
    return rows.sort((a, b) => a.start - b.start || a.who.localeCompare(b.who));
  };
  const PrintList = () => (
    <div className="cal-print-root">
      {p.days.filter((d) => (printScope === "all" || d.key === printScope) && listRows(d.key).length > 0).map((d) => {
        const rows = listRows(d.key);
        return (
          <section key={d.key} className="cal-pp cal-pl">
            <header><div><h1>{viewTitle}</h1><p><b>{d.label}</b> · {p.title}</p></div><span>GNDSF</span></header>
            <table>
              <thead><tr><th>დრო</th><th>{view === "ind" ? "წყვილი / მოცეკვავე" : "დასახელება"}</th><th>{view === "ind" ? "კლუბი" : "ტიპი"}</th><th>{view === "exam" ? "მსაჯი" : "ლექტორი"}</th><th>დარბაზი</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id}><td className="t" style={{ ["--c" as string]: r.color }}><b>{hhmm(r.start)}–{hhmm(r.start + r.dur)}</b></td><td className="n">{r.title}</td><td>{r.sub}</td><td>{r.who || "—"}</td><td>{r.room || "—"}</td></tr>
              ))}</tbody>
            </table>
            <footer>სულ: {rows.length}</footer>
          </section>
        );
      })}
    </div>
  );
  const ppLanes = (xs: GItem[]) => {
    const sorted = [...xs].sort((a, b) => a.start - b.start || b.dur - a.dur);
    const out: { i: GItem; lane: number; n: number }[] = [];
    let cl: { i: GItem; lane: number; n: number }[] = [], ends: number[] = [], cEnd = -1;
    const flush = () => { cl.forEach((c) => (c.n = ends.length)); out.push(...cl); cl = []; ends = []; };
    for (const i of sorted) {
      if (i.start >= cEnd && cl.length) flush();
      let l = ends.findIndex((e) => e <= i.start); if (l < 0) { l = ends.length; ends.push(0); }
      ends[l] = i.start + i.dur; cEnd = Math.max(cEnd, i.start + i.dur); cl.push({ i, lane: l, n: 1 });
    }
    flush();
    return out;
  };
  const PrintPages = () => {
    if (printMode === "list") return <PrintList />;
    const mm = (m: number, a: number, b: number) => ((m - a) * 150) / Math.max(60, b - a);
    return (
      <div className="cal-print-root">
        {printDays.map((d) => {
          const its = itemsFor(d.key), cs = withMissing(colsFor(d.key), its).filter((c) => its.some((i) => i.colKey === c.key) || c.key !== "");
          const a = Math.min(9 * 60, Math.floor(Math.min(...its.map((i) => i.start)) / 60) * 60), b = Math.max(24 * 60, Math.ceil(Math.max(...its.map((i) => i.start + i.dur)) / 60) * 60);
          const hrs: number[] = []; for (let m = a; m <= b; m += 60) hrs.push(m);
          return (
            <section key={d.key} className="cal-pp">
              <header><div><h1>{viewTitle}</h1><p><b>{d.label}</b> · {p.title}</p></div><span>GNDSF</span></header>
              <div className="pp-head" style={{ gridTemplateColumns: `34px repeat(${cs.length}, 1fr)` }}><div />{cs.map((c) => <div key={c.key}><i style={{ background: c.color }} />{c.name}</div>)}</div>
              <div className="pp-body" style={{ gridTemplateColumns: `34px repeat(${cs.length}, 1fr)`, height: `${mm(b, a, b)}mm` }}>
                <div className="pp-gut">{hrs.map((m) => <span key={m} style={{ top: `${mm(m, a, b)}mm` }}>{hhmm(m)}</span>)}</div>
                {cs.map((c) => (
                  <div key={c.key} className="pp-col">
                    {hrs.map((m) => <div key={m} className="pp-hl" style={{ top: `${mm(m, a, b)}mm` }} />)}
                    {ppLanes(its.filter((i) => i.colKey === c.key)).map(({ i, lane, n }) => (
                      <div key={i.id} className="pp-blk" style={{ top: `${mm(i.start, a, b)}mm`, height: `${(i.dur * 150) / Math.max(60, b - a) - 0.4}mm`, left: `calc(${(lane / n) * 100}% + .6mm)`, width: `calc(${100 / n}% - 1.2mm)`, ["--c" as string]: i.color }}>
                        <b>{hhmm(i.start)}–{hhmm(i.start + i.dur)}</b> {i.lines.join(" / ")}{i.sub && <small> · {i.sub}</small>}{i.meta && <small> · {i.meta}</small>}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    );
  };

  // ── side rail ───────────────────────────────────────────────
  const matchQ = (r: Req) => `${r.name} ${r.partner} ${r.club}`.toLowerCase().includes(q.toLowerCase());
  const isWait = (r: Req) => placed(r.id) < r.lessons;
  const list = reqs.filter(matchQ).sort((a, b) => Number(isWait(b)) - Number(isWait(a)) || a.name.localeCompare(b.name, "ka"));
  const waitN = reqs.filter(isWait).length;
  const dayN = (k: string) => (view === "ind" ? lessons.filter((l) => l.day === k).length : view === "sem" ? sessions.filter((s) => s.day === k && s.kind !== "QUALIFICATION_EXAM").length : view === "exam" ? sessions.filter((s) => s.day === k && s.kind === "QUALIFICATION_EXAM").length : lessons.filter((l) => l.day === k).length + sessions.filter((s) => s.day === k).length);
  const [durs, setDurs] = useState<Record<string, number>>({});
  useEffect(() => { try { setDurs(JSON.parse(localStorage.getItem(`cal-durs-${p.seminarId}`) ?? "{}")); } catch {} }, [p.seminarId]);
  const setDur = (k: string, v: number) => setDurs((d) => { const n = { ...d, [k]: Math.max(15, Math.min(480, v)) }; try { localStorage.setItem(`cal-durs-${p.seminarId}`, JSON.stringify(n)); } catch {} return n; });
  const [editChip, setEditChip] = useState<string | null>(null);
  const chip = (label: string, payload: unknown, dur: number, color: string, hint?: string) => {
    const d = durs[label] ?? dur;
    return (
      <div key={label} className={`cal-chip${editChip === label ? " edit" : ""}`} style={{ ["--c" as string]: color }} onPointerDown={(e) => api.current?.begin(e, { ...(payload as object), dur: d }, label, d)}>
        <svg className="grip" viewBox="0 0 10 16" width="10" height="16" aria-hidden><g fill="currentColor"><circle cx="2.5" cy="3" r="1.5" /><circle cx="7.5" cy="3" r="1.5" /><circle cx="2.5" cy="8" r="1.5" /><circle cx="7.5" cy="8" r="1.5" /><circle cx="2.5" cy="13" r="1.5" /><circle cx="7.5" cy="13" r="1.5" /></g></svg>
        <div className="cc-t"><b>{label}</b><small>{hint ? `${hint} · ` : ""}{d} წთ</small></div>
        <button type="button" className="cc-gear" title="სტანდარტული ხანგრძლივობა" onPointerDown={(e) => e.stopPropagation()} onClick={() => setEditChip(editChip === label ? null : label)}>⚙</button>
        {editChip === label && (
          <div className="cc-edit" onPointerDown={(e) => e.stopPropagation()}>
            <span>სტანდარტული ხანგრძლივობა</span>
            <div className="cc-dur">
              <button type="button" onClick={() => setDur(label, d - 15)}>−</button>
              <input type="number" min={15} max={480} step={5} value={d} onChange={(e) => setDur(label, Number(e.target.value) || d)} /><em>წთ</em>
              <button type="button" onClick={() => setDur(label, d + 15)}>+</button>
            </div>
            <small>ეხება მხოლოდ ახლად დადებულ ბლოკებს. კალენდარში უკვე დაფიქსირებული არ იცვლება.</small>
          </div>)}
      </div>
    );
  };
  const popL = pop?.kind === "lesson" ? lessons.find((l) => l.id === pop.id) : null;
  const popS = pop?.kind === "sess" ? sessions.find((s) => s.id === pop.id) : null;
  const dayLabel = (k: string) => p.days.find((d) => d.key === k)?.short ?? k;

  return (
    <div className="cal-app">
      <header className="cal-top">
        <a className="cal-back" href={p.backUrl} title="უკან სემინარზე">←</a>
        <div className="cal-title"><b>{p.title}</b><span>{p.sub}</span></div>
        <nav className="cal-views">
          {VIEWS.map(([k, l]) => <button key={k} className={view === k ? "on" : ""} onClick={() => { setView(k); setPop(null); setSel(null); setHi(null); }}>{l}</button>)}
        </nav>
        <div className="cal-actions">
          <button className="cal-btn cal-link" title="საჯარო განრიგის ბმული" onClick={() => setSettings(true)}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>ბმული</button>
          <div className="cal-menuwrap">
            <button className="cal-btn" onClick={() => setMenu(!menu)}>🖨 ბეჭდვა</button>
            {menu && (<><div className="cal-veil" onPointerDown={() => setMenu(false)} />
              <div className="cal-menu">
                <div className="cal-menu-h">ეს დღე · {dayLabel(day)}</div>
                <button onClick={() => doPrint(day, "cal")}>▦ კალენდრის სახით</button>
                <button onClick={() => doPrint(day, "list")}>☰ სიის სახით</button>
                <div className="cal-menu-h">ყველა დღე (თითო გვერდზე)</div>
                <button onClick={() => doPrint("all", "cal")}>▦ კალენდრის სახით</button>
                <button onClick={() => doPrint("all", "list")}>☰ სიის სახით</button>
                <a href={p.pdfAll} target="_blank" rel="noopener">PDF · ინდივიდუალურების ცხრილი</a>
              </div></>)}
          </div>
          {view === "ind" && <button className="cal-btn" disabled={mailList.length === 0} onClick={() => setModal(true)}>✉ წერილები <span className="bdg">{mailList.length}</span></button>}
          {view !== "ind" && <button className="cal-btn" disabled={(view === "exam" ? p.programRecipients.exam : p.programRecipients.sem) === 0} onClick={() => setProgModal(true)} title={view === "exam" ? "გამოცდის განრიგი მსაჯებს" : "სემინარების განრიგი მონაწილეებს"}>✉ წერილები <span className="bdg">{view === "exam" ? p.programRecipients.exam : p.programRecipients.sem}</span></button>}
          <button className={`cal-save${pending ? " busy" : ""}`} onClick={saveNow}>{pending ? "ინახება…" : saved ? "✓ შენახულია" : "შენახვა"}</button>
        </div>
      </header>

      <div className="cal-sub">
        <div className="cal-days">
          {p.days.map((d) => <button key={d.key} className={day === d.key ? "on" : ""} onClick={() => setDay(d.key)}>{d.label}<span>{dayN(d.key)}</span></button>)}
        </div>
        <div className="cal-tools">
          {(
            <div className="cal-halls"><span>დარბაზი:</span>
              {view !== "exam" && <button className={hallSel === "" ? "on" : ""} onClick={() => setHallSel("")}>ყველა</button>}
              {halls.map((h) => <span key={h.id} className="hchip"><button className={hallSel === h.id ? "on" : ""} onClick={() => setHallSel(h.id)}>{h.name}</button><i title="დარბაზის წაშლა" onClick={async () => { if (hallSel === h.id) setHallSel(""); setHalls((a) => a.filter((x) => x.id !== h.id)); setLessons((a) => a.map((l) => (l.hallId === h.id ? { ...l, hallId: "" } : l))); await track(p.hallRemove(h.id)); note("დარბაზი წაიშალა"); }}>×</i></span>)}
              {addingHall
                ? <form className="hadd" onSubmit={async (e) => { e.preventDefault(); const n = newHall.trim(); setAddingHall(false); setNewHall(""); if (!n) return; const r = await track(p.hallAdd(p.seminarId, n)); if (r.ok && r.id) setHalls((a) => [...a, { id: r.id!, name: n }]); else note("ვერ დაემატა"); }}>
                    <input autoFocus value={newHall} onChange={(e) => setNewHall(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (setAddingHall(false), setNewHall(""))} onBlur={() => { if (!newHall.trim()) setAddingHall(false); }} placeholder="დარბაზის სახელი…" maxLength={60} /><button type="submit">დამატება</button>
                  </form>
                : <button className="add" onClick={() => setAddingHall(true)}>＋ დარბაზი</button>}
            </div>)}
          {view === "ind" && <span className="cal-prog"><b>{Math.min(total, lessons.length)}/{total}</b> გაკვეთილი დაგეგმილია</span>}
          {bad.size > 0 ? <span className="cal-whywrap"><button className="cal-flag bad" onClick={() => setShowWhy(!showWhy)}>⚠ {bad.size} გადაფარვა · რატომ?</button>
            {showWhy && <div className="cal-why-pop">{[...why.entries()].filter(([id]) => !id.endsWith("~2")).map(([id, rs]) => <div key={id}><b>{labelOf(id)}</b>{rs.map((r, i) => <span key={i}>{r}</span>)}</div>)}</div>}</span> : <span className="cal-flag ok">✓ გადაფარვა არ არის</span>}
          <button className="cal-btn ghost" onClick={() => setRail(!rail)}>{rail ? "პანელის დახურვა" : "პანელის გახსნა"}</button>
        </div>
      </div>

      <div className={`cal-main${rail ? "" : " solo"}`}>
        {rail && (
          <aside className="cal-rail">
            {view === "ind" && (<>
              <p className="rail-help">გაკვეთილი ჩადეთ კალენდარში: აიღეთ ქვემოდან და გადაიტანეთ სასურველ დროზე.<br />დაგეგმვის შემდეგ „წერილები“ ღილაკით მონაწილეს განრიგი გაუგზავნეთ.</p>
              <div className="rail-h"><input placeholder="ძებნა: სახელი, სტუდია…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <div className="rail-list">
                {reqs.length === 0 && <p className="rail-empty">მოთხოვნები არ არის</p>}
                {([["wait", "დასაგეგმი", list.filter((r) => isWait(r))], ["done", "დაგეგმილი", list.filter((r) => !isWait(r))]] as const).map(([k, title, arr]) => arr.length > 0 && (
                  <div key={k} style={{ display: "contents" }}>
                    <div className={`rail-sec ${k}`}>{title}<span>{arr.length}</span></div>
                    {arr.map((r) => {
                      const pl = placed(r.id), left = r.lessons - pl, mine = lessons.filter((l) => l.reqId === r.id).sort((a, b) => (a.day + hhmm(a.start)).localeCompare(b.day + hhmm(b.start)));
                      return (
                        <div key={r.id} className={`rq${focus === r.id ? " foc" : ""}${left <= 0 ? " ok" : ""}`}>
                          <div className="rq-top">
                            <button className="rq-nm" onClick={() => setFocus(focus === r.id ? null : r.id)} title="კალენდარზე გამოყოფა">{r.name}{r.partner && <><br />{r.partner}</>}</button>
                            <a href={`${p.reqBase}#req-${r.id}`} title="მოთხოვნის დეტალები">↗</a><a href={r.pdf} target="_blank" rel="noopener" title="PDF">🖨</a>
                          </div>
                          <div className="rq-sub">{r.club || "—"}</div>
                          {left > 0 ? <span className="rq-badge wait">დარჩა {left} გაკვეთილის დაგეგმვა</span> : <span className="rq-badge ok">✓ ყველა გაკვეთილი დაგეგმილია{r.email ? (dirty.has(r.id) ? " · წერილი გასაგზავნია" : " · წერილი გაგზავნილია") : " · ელფოსტის გარეშე"}</span>}
                          <div className="rq-cnt"><span>გაკვეთილების რაოდენობა</span><button disabled={r.lessons <= Math.max(1, pl)} onClick={() => setCount(r, r.lessons - 1)}>−</button><b>{r.lessons}</b><button onClick={() => setCount(r, r.lessons + 1)}>+</button></div>
                          {left > 0 && <div className="rq-chips">{Array.from({ length: left }, (_, i) => (
                            <div key={i} className={`cal-chip sm${sel === r.id ? " sel" : ""}`} title="გადაათრიეთ კალენდარზე" onPointerDown={(e) => api.current?.begin(e, { type: "req", reqId: r.id }, `${full(r)} · ${pl + i + 1}`, IND_DUR)} onClick={() => setSel(sel === r.id ? null : r.id)}><span className="grip">⋮⋮</span><b>გაკვეთილი {pl + i + 1}</b><small>45 წთ</small></div>))}</div>}
                          {mine.length > 0 && <div className="rq-tl">{mine.map((l) => <div key={l.id}>{dayLabel(l.day)} · {hhmm(l.start)}–{hhmm(l.start + l.dur)} · {last(l.coachId) || "—"}{l.hallId ? ` · ${hallById.get(l.hallId)?.name}` : ""}</div>)}</div>}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>)}
            {view === "sem" && (<div className="rail-pad">
              <h3>სემინარის პროგრამა</h3>
              {chip("სემინარი", { type: "blk", kind: "GROUP_MASTERCLASS", dur: 90 }, 90, "#7a1620")}
              {chip("მსაჯთა სემინარი", { type: "blk", kind: "JUDGES_SEMINAR", dur: 120 }, 120, "#0369a1")}
              <h4>ამ დღეს</h4>
              {sessions.filter((s) => s.day === day && s.kind !== "QUALIFICATION_EXAM").sort((a, b) => a.start - b.start).map((s) => <div key={s.id} className={`rail-rowwrap${hi === s.id ? " on" : ""}`}><button className="rail-row" onClick={(e) => { setHi(s.id); setPop({ kind: "sess", id: s.id, x: e.clientX + 20, y: e.clientY }); }}><b>{hhmm(s.start)}–{hhmm(s.start + s.dur)}</b> {s.title}<small>{[s.coachId, s.coach2Id].filter(Boolean).map(last).join(" · ") || "ლექტორი არ არის"}{s.room ? ` · ${s.room}` : ""}</small></button><button className="rail-del" title="წაშლა" onClick={() => removeSess(s)}>×</button></div>)}
            </div>)}
            {view === "exam" && (<div className="rail-pad">
              <h3>სამსაჯო გამოცდა</h3>
              {p.judgeCounts.map((j) => chip(`${j.cat} კატეგორია`, { type: "blk", kind: "QUALIFICATION_EXAM", title: `საკვალიფიკაციო გამოცდა · ${j.cat} კატეგორია`, dur: 60 }, 60, EXAM_COLOR, `${j.n} მსაჯი`))}
              {chip("სხვა გამოცდა", { type: "blk", kind: "QUALIFICATION_EXAM", title: "გამოცდა", dur: 60 }, 60, EXAM_COLOR)}
              <h4>ამ დღეს</h4>
              {sessions.filter((s) => s.day === day && s.kind === "QUALIFICATION_EXAM").sort((a, b) => a.start - b.start).map((s) => <div key={s.id} className={`rail-rowwrap${hi === s.id ? " on" : ""}`}><button className="rail-row" onClick={(e) => { setHi(s.id); setPop({ kind: "sess", id: s.id, x: e.clientX + 20, y: e.clientY }); }}><b>{hhmm(s.start)}–{hhmm(s.start + s.dur)}</b> {s.title}<small>{s.room || "დარბაზი არ არის"}{s.coachId ? ` · ${last(s.coachId)}` : ""}</small></button><button className="rail-del" title="წაშლა" onClick={() => removeSess(s)}>×</button></div>)}
            </div>)}
            {view === "all" && (<div className="rail-pad">
              <h3>სრული კალენდარი</h3>
              <p>ყველაფერი ერთად, ლექტორების მიხედვით. რედაქტირება ისევე შეიძლება, როგორც ცალკეულ ხედებში.</p>
              {([["sem", "სემინარები", "#7a1620"], ["ind", "ინდივიდუალურები", "#0369a1"], ["exam", "გამოცდები", EXAM_COLOR]] as const).map(([k, l, c]) => (
                <label key={k} className="rail-chk"><input type="checkbox" checked={show.has(k)} onChange={() => setShow((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })} /><i style={{ background: c }} />{l}</label>
              ))}
              <h4>ლექტორები</h4>
              {p.coaches.map((c) => <div key={c.id} className="rail-lg"><i style={{ background: c.color }} />{c.name}</div>)}
            </div>)}
          </aside>
        )}
        <main className="cal-stage">
          {view === "ind" && sel && <div className="cal-hint">აირჩიეთ ადგილი კალენდარზე (ან გადაათრიეთ) — {full(reqById.get(sel))}</div>}
          <TimeGrid cols={cols} items={items} startMin={startMin} endMin={endMin} apiRef={api} check={check} onMove={onMove} onResize={onResize} onOpen={onOpen} onRemove={(id) => { const l = lessons.find((x) => x.id === id); if (l) return removeLesson(l); const s = sessions.find((x) => x.id === id.replace("~2", "")); if (s) removeSess(s); }} onDropNew={onDropNew} onCreate={onCreate}
            empty="ლექტორი არ არის დამატებული." />
        </main>
      </div>

      {pop && (popL || popS) && (
        <>
          <div className="cal-veil" onPointerDown={() => setPop(null)} />
          <div className="cal-pop" style={{ left: Math.max(8, Math.min(pop.x + 10, (typeof window !== "undefined" ? window.innerWidth : 1200) - 340)), top: Math.max(8, Math.min(pop.y, (typeof window !== "undefined" ? window.innerHeight : 800) - 780)) }}>
            {popL && (() => {
              const r = reqById.get(popL.reqId);
              return (<>
                <h4>{full(r)}</h4><p>{r?.club}</p>
                <Field label="დრო"><input type="time" step={300} value={hhmm(popL.start)} onChange={(e) => e.target.value && patchLesson(popL, { start: toMin(e.target.value) })} /><span className="mid">–</span><b>{hhmm(popL.start + popL.dur)}</b></Field>
                <Field label="ხანგრძლივობა"><Dur v={popL.dur} on={(d) => patchLesson(popL, { dur: d })} /></Field>
                <Field label="ლექტორი"><Opts items={p.coaches.map((c) => ({ id: c.id, label: c.name.split(" ").slice(-1)[0], color: c.color }))} v={popL.coachId} on={(v) => patchLesson(popL, { coachId: v })} /></Field>
                {halls.length > 0 && <Field label="დარბაზი"><Opts items={halls.map((h) => ({ id: h.id, label: h.name }))} v={popL.hallId} on={(v) => patchLesson(popL, { hallId: v })} /></Field>}
                <Field label="დღე"><Opts items={p.days.map((d) => ({ id: d.key, label: d.short }))} v={popL.day} on={(v) => patchLesson(popL, { day: v })} /></Field>
                <div className="pop-row"><a href={`${p.reqBase}#req-${popL.reqId}`}>მოთხოვნა →</a><button className="del" onClick={() => removeLesson(popL)}>წაშლა კალენდრიდან</button></div>
              </>);
            })()}
            {popS && <SessEditor key={popS.id} s={popS} coaches={p.coaches} halls={halls} days={p.days} onSave={(ch) => { patchSess(popS, ch); setPop(null); }} onDelete={() => removeSess(popS)} />}
          </div>
        </>
      )}

      {modal && (
        <div className="cal-modalbg" onPointerDown={(e) => e.target === e.currentTarget && !busy && setModal(false)}>
          <div className="cal-modal">
            <h3>წერილების გაგზავნა</h3><p>თითოეულს გაეგზავნება მისი ცხრილი (PDF-ითაც). იგზავნება მხოლოდ ახალი ან შეცვლილი ცხრილის მქონეებზე.</p>
            <div className="mb-scroll">
              <h5>გაიგზავნება ({mailList.length})</h5>
              {mailList.map((r) => <div key={r.id} className="mrow"><b>{full(r)}</b><small>{lessons.filter((l) => l.reqId === r.id).sort((a, b) => (a.day + hhmm(a.start)).localeCompare(b.day + hhmm(b.start))).map((l) => `${dayLabel(l.day)} ${hhmm(l.start)}`).join(" · ")}</small></div>)}
              {noMail.length > 0 && <><h5>ელფოსტა არ აქვთ ({noMail.length})</h5>{noMail.map((r) => <div key={r.id} className="mrow"><b>{full(r)}</b><small>გამოტოვდება</small></div>)}</>}
            </div>
            <footer><button className="cal-btn" disabled={busy} onClick={() => setModal(false)}>გაუქმება</button><button className="cal-save" disabled={busy} onClick={send}>{busy ? "იგზავნება…" : `გაგზავნა (${mailList.length})`}</button></footer>
          </div>
        </div>
      )}
      {progModal && (
        <div className="cal-modalbg" onPointerDown={(e) => e.target === e.currentTarget && !busy && setProgModal(false)}>
          <div className="cal-modal">
            <h3>{view === "exam" ? "გამოცდის განრიგი მსაჯებს" : "სემინარების განრიგი მონაწილეებს"}</h3>
            <p>{view === "exam" ? "დადასტურებულ მსაჯებს გაეგზავნებათ მხოლოდ საკვალიფიკაციო გამოცდის განრიგი (მათი კატეგორიის მიხედვით)." : "დადასტურებულ სპორტსმენებსა და მწვრთნელებს გაეგზავნებათ მხოლოდ სემინარების განრიგი. ინდივიდუალური გაკვეთილების წერილი ცალკეა და არ ერევა."} წერილში ჩანს ცხრილი და საჯარო განრიგის ბმული.</p>
            <div className="mb-scroll"><h5>მიმღებები: {view === "exam" ? p.programRecipients.exam : p.programRecipients.sem}</h5></div>
            <footer><button className="cal-btn" disabled={busy} onClick={() => setProgModal(false)}>გაუქმება</button><button className="cal-save" disabled={busy} onClick={sendProg}>{busy ? "იგზავნება…" : "გაგზავნა"}</button></footer>
          </div>
        </div>
      )}
      {settings && (
        <div className="cal-modalbg" onPointerDown={(e) => e.target === e.currentTarget && setSettings(false)}>
          <div className="cal-modal">
            <h3>საჯარო განრიგის ბმული</h3><p>ბმული ხსნის განრიგს (სემინარები, ინდივიდუალურები, გამოცდები) კოდის გარეშე. ტელეფონი და ელფოსტა არ ჩანს.</p>
            <div className="cal-settings mb-scroll">
              <div className="lnk"><input readOnly value={p.publicUrl} onFocus={(e) => e.currentTarget.select()} /><button className="cal-btn" onClick={async () => { try { await navigator.clipboard.writeText(p.publicUrl); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {} }}>{copied ? "✓" : "კოპირება"}</button><a className="cal-btn" href={p.publicUrl} target="_blank" rel="noopener">გახსნა ↗</a></div>
            </div>
            <footer><button className="cal-btn" onClick={() => setSettings(false)}>დახურვა</button></footer>
          </div>
        </div>
      )}
      {toast && <div className="cal-toast">{toast}</div>}
      {mounted && printScope !== null && createPortal(<PrintPages />, document.body)}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div className="pf"><label>{label}</label><div className="pf-in">{children}</div></div>; }
function Opts({ items, v, on }: { items: { id: string; label: string; color?: string }[]; v: string; on: (v: string) => void }) {
  return <div className="opts">{items.map((i) => <button key={i.id} type="button" className={v === i.id ? "on" : ""} style={{ ["--c" as string]: i.color ?? "#7a1620" }} onClick={() => on(i.id)}>{i.color && <i />}{i.label}</button>)}</div>;
}
function Dur({ v, on }: { v: number; on: (d: number) => void }) {
  return <div className="durs"><button onClick={() => on(Math.max(15, v - 15))}>−</button><b>{v} წთ</b><button onClick={() => on(Math.min(600, v + 15))}>+</button>{[45, 60, 90].map((d) => <button key={d} className={v === d ? "on" : ""} onClick={() => on(d)}>{d}</button>)}</div>;
}
function SessEditor({ s, coaches, halls, days, onSave, onDelete }: { s: Sess; coaches: Coach[]; halls: Hall[]; days: { key: string; short: string }[]; onSave: (c: Partial<Sess>) => void; onDelete: () => void }) {
  const [d, setD] = useState(s);
  const set = (c: Partial<Sess>) => setD((x) => ({ ...x, ...c }));
  return (<>
    <h4>{s.kind === "QUALIFICATION_EXAM" ? "გამოცდა" : "სესია"}</h4>
    <Field label="დასახელება"><input className="txt" value={d.title} onChange={(e) => set({ title: e.target.value })} /></Field>
    <Field label="ტიპი"><Opts items={Object.entries(KINDS).map(([k, l]) => ({ id: k, label: l }))} v={d.kind} on={(v) => set({ kind: v })} /></Field>
    <Field label="ლექტორი / მსაჯი (მაქს. 2)"><div className="opts">
      <button type="button" className={!d.coachId ? "on" : ""} onClick={() => set({ coachId: "", coach2Id: "" })}>საერთო</button>
      {coaches.map((c) => { const on = d.coachId === c.id || d.coach2Id === c.id; return (
        <button key={c.id} type="button" className={on ? "on" : ""} style={{ ["--c" as string]: c.color }} onClick={() => {
          const cur = [d.coachId, d.coach2Id].filter(Boolean);
          const next = on ? cur.filter((x) => x !== c.id) : cur.length >= 2 ? [cur[0], c.id] : [...cur, c.id];
          set({ coachId: next[0] ?? "", coach2Id: next[1] ?? "" });
        }}><i />{c.name.split(" ").slice(-1)[0]}</button>); })}
    </div></Field>
    <Field label="დარბაზი">{halls.length > 0 ? <Opts items={[{ id: "", label: "—" }, ...halls.map((h) => ({ id: h.name, label: h.name }))]} v={d.room} on={(v) => set({ room: v })} /> : <input className="txt" value={d.room} onChange={(e) => set({ room: e.target.value })} placeholder="დარბაზი" />}</Field>
    <Field label="დრო"><input type="time" step={300} value={hhmm(d.start)} onChange={(e) => e.target.value && set({ start: toMin(e.target.value) })} /><span className="mid">–</span><input type="time" step={300} value={hhmm(d.start + d.dur)} onChange={(e) => e.target.value && toMin(e.target.value) > d.start && set({ dur: toMin(e.target.value) - d.start })} /></Field>
    <Field label="ხანგრძლივობა"><Dur v={d.dur} on={(x) => set({ dur: x })} /></Field>
    <Field label="დღე"><Opts items={days.map((x) => ({ id: x.key, label: x.short }))} v={d.day} on={(v) => set({ day: v })} /></Field>
    <div className="pop-row"><button className="del" onClick={onDelete}>წაშლა</button><button className="cal-save" onClick={() => onSave({ title: d.title || KINDS[d.kind], kind: d.kind, coachId: d.coachId, coach2Id: d.coach2Id, room: d.room, day: d.day, start: d.start, dur: d.dur })}>მზადაა</button></div>
  </>);
}
