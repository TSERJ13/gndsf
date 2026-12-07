"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./scheduler.css";

export type SCoach = { id: string; name: string; color: string };
export type SHall = { id: string; name: string };
export type SLesson = { id: string; reqId: string; day: string; start: number; dur: number; coachId: string; hallId: string };
export type SReq = { id: string; name: string; partner: string; club: string; lessons: number; email: boolean; dirty: boolean; pdf: string };
type Res = { ok: boolean; id?: string; error?: string };

type Props = {
  days: { key: string; label: string }[];
  coaches: SCoach[];
  halls: SHall[];
  requests: SReq[];
  initial: SLesson[];
  place: (i: { requestId: string; lessonId: string | null; day: string; start: number; dur: number; coachId: string | null; hallId: string | null }) => Promise<Res>;
  unplace: (lessonId: string) => Promise<Res>;
  sendMails: (seminarId: string) => Promise<{ ok: boolean; count: number }>;
  setLessonsCount: (requestId: string, n: number) => Promise<Res>;
  seminarId: string;
  focusId?: string;
  reqBase: string;
  pdfAll: string;
  title: string;
};

const PPM = 2, SNAP = 15;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const DURS = [30, 45, 60, 90];

type Drag =
  | { kind: "new"; reqId: string; label: string; x: number; y: number }
  | { kind: "move"; id: string; grab: number; x: number; y: number; label: string }
  | { kind: "resize"; id: string };
type Prev = { key: string; day: string; start: number; dur: number; bad: boolean; coachId: string; hallId: string };

export default function Scheduler(p: Props) {
  const [reqs, setReqs] = useState<SReq[]>(p.requests);
  const [panel, setPanel] = useState(true);
  const [tabF, setTabF] = useState<"wait" | "done" | "all">("wait");
  const [focus, setFocus] = useState<string | null>(p.focusId ?? null);
  const [printScope, setPrintScope] = useState<string | null>(null);
  const [printMenu, setPrintMenu] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [lessons, setLessons] = useState<SLesson[]>(p.initial);
  const [day, setDay] = useState(() => p.initial.filter((l) => l.reqId === p.focusId).sort((a, b) => a.day.localeCompare(b.day))[0]?.day ?? p.days[0]?.key ?? "");
  const [view, setView] = useState<"coach" | "hall">("coach");
  const [defCoach, setDefCoach] = useState(p.coaches[0]?.id ?? "");
  const [defHall, setDefHall] = useState(p.halls[0]?.id ?? "");
  const [defDur, setDefDur] = useState(45);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null); // request selected for tap-to-place
  const [drag, setDrag] = useState<Drag | null>(null);
  const [prev, setPrev] = useState<Prev | null>(null);
  const [pop, setPop] = useState<{ id: string; x: number; y: number } | null>(null);
  const [dirty, setDirty] = useState<Set<string>>(() => new Set(reqs.filter((r) => r.dirty).map((r) => r.id)));
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const dragRef = useRef<Drag | null>(null);
  const prevRef = useRef<Prev | null>(null);
  const lessonsRef = useRef(lessons);
  lessonsRef.current = lessons;

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2600); };
  const startMin = useMemo(() => Math.min(9 * 60, ...lessons.map((l) => Math.floor(l.start / 60) * 60)), [lessons]);
  const endMin = useMemo(() => Math.max(21 * 60, ...lessons.map((l) => Math.ceil((l.start + l.dur) / 60) * 60)), [lessons]);
  const H = (endMin - startMin) * PPM;
  const reqById = useMemo(() => new Map(reqs.map((r) => [r.id, r])), [reqs]);
  const coachById = useMemo(() => new Map(p.coaches.map((c) => [c.id, c])), [p.coaches]);
  const hallById = useMemo(() => new Map(p.halls.map((h) => [h.id, h])), [p.halls]);

  // columns of the current view
  const extra = lessons.some((l) => l.day === day && !(view === "coach" ? l.coachId : l.hallId));
  const cols: { key: string; name: string; sub: string; color: string }[] = [
    ...(view === "coach"
      ? p.coaches.map((c) => ({ key: c.id, name: c.name, sub: "ლექტორი", color: c.color }))
      : p.halls.map((h) => ({ key: h.id, name: h.name, sub: "დარბაზი", color: "#7a1620" }))),
    ...(extra ? [{ key: "", name: view === "coach" ? "ლექტორის გარეშე" : "დარბაზის გარეშე", sub: "", color: "#9b938b" }] : []),
  ];

  const placedCount = (rid: string) => lessons.filter((l) => l.reqId === rid).length;
  const colorOf = (l: { coachId: string }) => coachById.get(l.coachId)?.color ?? "#7a1620";

  // conflicts: same lecturer / hall / participant at the same time
  const conflicts = useCallback((l: { id: string; reqId: string; day: string; start: number; dur: number; coachId: string; hallId: string }, all: SLesson[]) =>
    all.some((o) => o.id !== l.id && o.day === l.day && o.start < l.start + l.dur && l.start < o.start + o.dur &&
      (o.reqId === l.reqId || (!!l.coachId && o.coachId === l.coachId) || (!!l.hallId && o.hallId === l.hallId))), []);
  const bad = useMemo(() => new Set(lessons.filter((l) => conflicts(l, lessons)).map((l) => l.id)), [lessons, conflicts]);

  const persist = useCallback(async (l: SLesson, before: SLesson | null) => {
    setDirty((d) => new Set(d).add(l.reqId));
    const r = await p.place({ requestId: l.reqId, lessonId: l.id.startsWith("tmp") ? null : l.id, day: l.day, start: l.start, dur: l.dur, coachId: l.coachId || null, hallId: l.hallId || null });
    if (r.ok && r.id) setLessons((a) => a.map((x) => (x.id === l.id ? { ...x, id: r.id! } : x)));
    else {
      setLessons((a) => (before ? a.map((x) => (x.id === l.id ? before : x)) : a.filter((x) => x.id !== l.id)));
      showToast("ვერ შეინახა, სცადეთ თავიდან");
    }
    return r;
  }, [p]);

  const commitPlace = (reqId: string, t: Prev) => {
    const l: SLesson = { id: `tmp${Date.now()}`, reqId, day: t.day, start: t.start, dur: t.dur, coachId: t.coachId, hallId: t.hallId };
    setLessons((a) => [...a, l]);
    void persist(l, null);
  };

  // target under the pointer
  const target = (x: number, y: number, grab: number, dur: number, ignore: string | null, reqId: string): Prev | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-col]");
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const raw = startMin + (y - rect.top - grab) / PPM;
    const start = Math.min(endMin - dur, Math.max(startMin, Math.round(raw / SNAP) * SNAP));
    const key = el.dataset.col ?? "";
    const coachId = view === "coach" ? key : defCoach;
    const hallId = view === "hall" ? key : defHall;
    const t: Prev = { key, day, start, dur, coachId, hallId, bad: false };
    t.bad = conflicts({ id: ignore ?? "new", reqId, day, start, dur, coachId, hallId }, lessonsRef.current);
    return t;
  };

  useEffect(() => {
    if (!drag) return;
    const mv = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (d.kind === "new") {
        dragRef.current = { ...d, x: e.clientX, y: e.clientY }; setDrag(dragRef.current);
        const t = target(e.clientX, e.clientY, 10, defDur, null, d.reqId); prevRef.current = t; setPrev(t);
      } else if (d.kind === "move") {
        dragRef.current = { ...d, x: e.clientX, y: e.clientY }; setDrag(dragRef.current);
        const l = lessonsRef.current.find((x) => x.id === d.id); if (!l) return;
        const t = target(e.clientX, e.clientY, d.grab, l.dur, l.id, l.reqId);
        if (t) { t.coachId = view === "coach" ? t.key : l.coachId; t.hallId = view === "hall" ? t.key : l.hallId; t.bad = conflicts({ id: l.id, reqId: l.reqId, day, start: t.start, dur: l.dur, coachId: t.coachId, hallId: t.hallId }, lessonsRef.current); }
        prevRef.current = t; setPrev(t);
      } else {
        const l = lessonsRef.current.find((x) => x.id === d.id); if (!l) return;
        const col = document.querySelector<HTMLElement>(`[data-col="${view === "coach" ? l.coachId : l.hallId}"]`);
        if (!col) return;
        const m = startMin + (e.clientY - col.getBoundingClientRect().top) / PPM;
        const dur = Math.min(240, Math.max(15, Math.round((m - l.start) / SNAP) * SNAP));
        setLessons((a) => a.map((x) => (x.id === l.id ? { ...x, dur } : x)));
      }
    };
    const up = () => {
      const d = dragRef.current, t = prevRef.current;
      dragRef.current = null; prevRef.current = null; setDrag(null); setPrev(null);
      if (!d) return;
      if (d.kind === "new" && t) commitPlace(d.reqId, t);
      else if (d.kind === "move" && t) {
        const before = lessonsRef.current.find((x) => x.id === d.id); if (!before) return;
        const next = { ...before, day: t.day, start: t.start, coachId: t.coachId, hallId: t.hallId };
        setLessons((a) => a.map((x) => (x.id === d.id ? next : x))); void persist(next, before);
      } else if (d.kind === "resize") {
        const l = lessonsRef.current.find((x) => x.id === d.id); if (l) void persist(l, resizeBefore.current);
      }
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!drag, view, day, defCoach, defHall, defDur, startMin, endMin]);

  const resizeBefore = useRef<SLesson | null>(null);
  const begin = (d: Drag) => { dragRef.current = d; setDrag(d); setPop(null); };

  const unplace = async (l: SLesson) => {
    setPop(null);
    setLessons((a) => a.filter((x) => x.id !== l.id));
    setDirty((d) => new Set(d).add(l.reqId));
    const r = l.id.startsWith("tmp") ? { ok: true } : await p.unplace(l.id);
    if (!r.ok) { setLessons((a) => [...a, l]); showToast("ვერ წაიშალა"); }
  };
  const patch = (l: SLesson, ch: Partial<SLesson>) => {
    const next = { ...l, ...ch };
    setLessons((a) => a.map((x) => (x.id === l.id ? next : x))); void persist(next, l);
  };

  // tap-to-place: pick a lesson chip, then click an empty spot
  const clickCol = (e: React.MouseEvent<HTMLDivElement>, key: string) => {
    if (!sel || e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const start = Math.min(endMin - defDur, Math.max(startMin, Math.round((startMin + (e.clientY - rect.top) / PPM) / SNAP) * SNAP));
    commitPlace(sel, { key, day, start, dur: defDur, bad: false, coachId: view === "coach" ? key : defCoach, hallId: view === "hall" ? key : defHall });
    if (placedCount(sel) + 1 >= (reqById.get(sel)?.lessons ?? 0)) setSel(null);
  };

  const mailList = reqs.filter((r) => r.email && placedCount(r.id) >= r.lessons && placedCount(r.id) > 0 && dirty.has(r.id));
  const noMail = reqs.filter((r) => !r.email && placedCount(r.id) >= r.lessons && placedCount(r.id) > 0);
  const total = reqs.reduce((n, r) => n + r.lessons, 0);
  const done = Math.min(total, lessons.length);

  const match = (r: SReq) => `${r.name} ${r.partner} ${r.club}`.toLowerCase().includes(q.toLowerCase());
  const isWait = (r: SReq) => placedCount(r.id) < r.lessons;
  const list = reqs.filter(match).filter((r) => (tabF === "all" ? true : tabF === "wait" ? isWait(r) : !isWait(r))).sort((a, b) => Number(isWait(b)) - Number(isWait(a)) || a.name.localeCompare(b.name, "ka"));
  const waitN = reqs.filter(isWait).length;
  const dayCount = (k: string) => lessons.filter((l) => l.day === k).length;
  const lines: number[] = []; for (let m = startMin; m <= endMin; m += 15) lines.push(m);
  const gridCols = `60px repeat(${Math.max(cols.length, 1)}, minmax(190px, 1fr))`;
  const popL = pop ? lessons.find((l) => l.id === pop.id) : null;
  const dayLabel = (k: string) => p.days.find((d) => d.key === k)?.label ?? k;
  const short = (k: string) => dayLabel(k).split(",")[0];
  const lec = (id: string) => coachById.get(id)?.name ?? "";
  const setCount = async (r: SReq, n: number) => {
    const min = Math.max(1, placedCount(r.id));
    const v = Math.min(20, Math.max(min, n));
    if (v === r.lessons) return;
    setReqs((a) => a.map((x) => (x.id === r.id ? { ...x, lessons: v } : x)));
    const res = await p.setLessonsCount(r.id, v);
    if (!res.ok) { setReqs((a) => a.map((x) => (x.id === r.id ? r : x))); showToast("ვერ შეინახა"); }
  };

  const send = async () => {
    setBusy(true);
    const r = await p.sendMails(p.seminarId);
    setBusy(false); setModal(false);
    setDirty(new Set());
    showToast(r.count ? `იგზავნება ${r.count} წერილი` : "გასაგზავნი წერილი არ არის");
  };
  const doPrint = (scope: string) => { setPrintMenu(false); setPrintScope(scope); setTimeout(() => { window.print(); setPrintScope(null); }, 80); };

  // print layout: a matrix per day (rows = start times, columns = lecturers) + a list per pair
  const printDays = printScope === null ? [] : printScope === "all" ? p.days : p.days.filter((d) => d.key === printScope);
  const PrintView = () => (
    <div className="sch-print-root">
      <h1>{p.title}</h1>
      {printDays.map((d) => {
        const ls = lessons.filter((l) => l.day === d.key).sort((a, b) => a.start - b.start);
        if (!ls.length) return null;
        const starts = [...new Set(ls.map((l) => l.start))];
        const cs = [...p.coaches.filter((c) => ls.some((l) => l.coachId === c.id)), ...(ls.some((l) => !l.coachId) ? [{ id: "", name: "—", color: "#999" }] : [])];
        return (
          <section key={d.key}>
            <h2>{d.label}</h2>
            <table><thead><tr><th>დრო</th>{cs.map((c) => <th key={c.id}>{c.name}</th>)}</tr></thead>
              <tbody>{starts.map((st) => (
                <tr key={st}><td className="tm">{hhmm(st)}</td>{cs.map((c) => (
                  <td key={c.id}>{ls.filter((l) => l.start === st && l.coachId === c.id).map((l) => {
                    const r = reqById.get(l.reqId);
                    return <div key={l.id} className="cell"><b>{r?.name}</b>{r?.partner && <div>{r.partner}</div>}<small>{hhmm(l.start)}–{hhmm(l.start + l.dur)}{l.hallId ? ` · ${hallById.get(l.hallId)?.name}` : ""}{r?.club ? ` · ${r.club}` : ""}</small></div>;
                  })}</td>
                ))}</tr>
              ))}</tbody></table>
          </section>
        );
      })}
      {printScope === "all" && (
        <section className="brk">
          <h2>მოცეკვავეების მიხედვით</h2>
          <table><thead><tr><th>წყვილი</th><th>სტუდია</th><th>გაკვეთილები</th></tr></thead>
            <tbody>{reqs.filter((r) => placedCount(r.id) > 0).sort((a, b) => a.name.localeCompare(b.name, "ka")).map((r) => (
              <tr key={r.id}><td><b>{r.name}</b>{r.partner && <div>{r.partner}</div>}</td><td>{r.club}</td>
                <td>{lessons.filter((l) => l.reqId === r.id).sort((a, b) => (a.day + hhmm(a.start)).localeCompare(b.day + hhmm(b.start))).map((l) => (
                  <div key={l.id}>{short(l.day)} · {hhmm(l.start)}–{hhmm(l.start + l.dur)} · {lec(l.coachId) || "—"}{l.hallId ? ` · ${hallById.get(l.hallId)?.name}` : ""}</div>
                ))}</td></tr>
            ))}</tbody></table>
        </section>
      )}
    </div>
  );

  return (
    <div className="sch">
      <div className="sch-top">
        <div className="sch-bar">
          <button type="button" className={`sch-send ghost${panel ? " on" : ""}`} onClick={() => setPanel(!panel)}>
            👥 მოთხოვნები <span className="n">{waitN}</span>
          </button>
          <div className="sch-progress">
            <b>{done} / {total}</b> <span style={{ color: "var(--muted)" }}>გაკვეთილი დაგეგმილია</span>
            <div className="sch-meter"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
          </div>
          {bad.size > 0 ? <span className="sch-pill bad">⚠ {bad.size} გადაფარვა</span> : lessons.length > 0 ? <span className="sch-pill good">✓ გადაფარვის გარეშე</span> : null}
          {focus && <button type="button" className="sch-pill" onClick={() => setFocus(null)}>ფილტრი: {reqById.get(focus)?.name} ✕</button>}
        </div>
        <div className="sch-bar">
          <div className="sch-menuwrap">
            <button type="button" className="sch-send ghost" onClick={() => setPrintMenu(!printMenu)}>🖨 ამობეჭდვა</button>
            {printMenu && (
              <>
                <div style={{ position: "fixed", inset: 0, zIndex: 40 }} onPointerDown={() => setPrintMenu(false)} />
                <div className="sch-menu">
                  <button type="button" onClick={() => doPrint(day)}>კალენდარი · {short(day)}</button>
                  <button type="button" onClick={() => doPrint("all")}>კალენდარი · ყველა დღე + მოცეკვავეების სია</button>
                  <a href={p.pdfAll} target="_blank" rel="noopener">PDF · ყველა ინდივიდუალური</a>
                </div>
              </>
            )}
          </div>
          <button className="sch-send" disabled={mailList.length === 0} onClick={() => setModal(true)}>
            ✉ წერილების გაგზავნა <span className="n">{mailList.length}</span>
          </button>
        </div>
      </div>

      <div className={`sch-main${panel ? "" : " solo"}`}>
        {panel && (
        <aside className={`sch-panel${drag?.kind === "move" ? " drop" : ""}`}>
          <div className="sch-ph">
            <h2>მოთხოვნები <span>{reqs.length}</span></h2>
            <input className="sch-search" placeholder="ძებნა სახელით ან სტუდიით…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="sch-seg">
              <button type="button" className={tabF === "wait" ? "on" : ""} onClick={() => setTabF("wait")}>მოლოდინში {waitN}</button>
              <button type="button" className={tabF === "done" ? "on" : ""} onClick={() => setTabF("done")}>დაგეგმილი {reqs.length - waitN}</button>
              <button type="button" className={tabF === "all" ? "on" : ""} onClick={() => setTabF("all")}>ყველა</button>
            </div>
            <div className="sch-row">გაკვეთილის ხანგრძლივობა
              <div className="sch-opts">{DURS.map((d) => <button key={d} type="button" className={`sch-opt${defDur === d ? " on" : ""}`} onClick={() => setDefDur(d)}>{d} წთ</button>)}</div>
            </div>
            {view === "hall" && p.coaches.length > 0 && (
              <div className="sch-row">ლექტორი ჩაგდებისას
                <div className="sch-opts">{p.coaches.map((c) => <button key={c.id} type="button" className={`sch-opt${defCoach === c.id ? " on" : ""}`} style={{ ["--c" as string]: c.color }} onClick={() => setDefCoach(c.id)}><i />{c.name.split(" ").slice(-1)[0]}</button>)}</div>
              </div>
            )}
            {view === "coach" && p.halls.length > 0 && (
              <div className="sch-row">დარბაზი ჩაგდებისას
                <div className="sch-opts">{p.halls.map((h) => <button key={h.id} type="button" className={`sch-opt${defHall === h.id ? " on" : ""}`} onClick={() => setDefHall(h.id)}>{h.name}</button>)}</div>
              </div>
            )}
          </div>
          {sel && <div className="sch-hint" style={{ marginTop: 10 }}>დააკლიკეთ კალენდარზე ადგილს (ან გადათრიეთ)</div>}
          <div className="sch-plist">
            {list.length === 0 && <div className="sch-empty">{reqs.length === 0 ? "მოთხოვნები არ არის" : "ამ ფილტრით არავინაა"}</div>}
            {list.map((r) => {
              const placed = placedCount(r.id), left = r.lessons - placed;
              const mine = lessons.filter((l) => l.reqId === r.id).sort((a, b) => (a.day + hhmm(a.start)).localeCompare(b.day + hhmm(b.start)));
              return (
                <div key={r.id} className={`sch-person${focus === r.id ? " foc" : ""}${left <= 0 ? " ok" : ""}`}>
                  <div className="top">
                    <button type="button" className="nm" onClick={() => setFocus(focus === r.id ? null : r.id)} title="კალენდარზე გამოყოფა">{r.name}{r.partner && <><br />{r.partner}</>}</button>
                    <a className="pr" href={`${p.reqBase}#req-${r.id}`} title="მოთხოვნის დეტალები">↗</a>
                    <a className="pr" href={r.pdf} target="_blank" rel="noopener" title="ამ წყვილის ცხრილი (PDF)">🖨</a>
                  </div>
                  <div className="sub">{r.club || "—"}</div>
                  <div className="cnt">
                    <span>გაკვეთილები</span>
                    <button type="button" onClick={() => setCount(r, r.lessons - 1)} disabled={r.lessons <= Math.max(1, placed)}>−</button>
                    <b>{placed}/{r.lessons}</b>
                    <button type="button" onClick={() => setCount(r, r.lessons + 1)}>+</button>
                    {left <= 0 && <i className={r.email ? (dirty.has(r.id) ? "m" : "g") : ""}>{r.email ? (dirty.has(r.id) ? "● გასაგზავნი" : "✓ გაგზავნილი") : "ელფოსტის გარეშე"}</i>}
                  </div>
                  {left > 0 && (
                    <div className="sch-chips">
                      {Array.from({ length: left }, (_, i) => {
                        const n = placed + i + 1;
                        return (
                          <div key={i} className={`sch-chip${sel === r.id ? " sel" : ""}`}
                            onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); begin({ kind: "new", reqId: r.id, label: `${r.name}${r.partner ? " / " + r.partner : ""} · ${n}`, x: e.clientX, y: e.clientY }); }}
                            onClick={() => setSel(sel === r.id ? null : r.id)}>
                            <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.8" /><circle cx="15" cy="6" r="1.8" /><circle cx="9" cy="12" r="1.8" /><circle cx="15" cy="12" r="1.8" /><circle cx="9" cy="18" r="1.8" /><circle cx="15" cy="18" r="1.8" /></svg>
                            გაკვეთილი {n}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {mine.length > 0 && <div className="tl">{mine.map((l) => <div key={l.id}>{short(l.day)} · {hhmm(l.start)}–{hhmm(l.start + l.dur)} · {lec(l.coachId).split(" ").slice(-1)[0] || "—"}{l.hallId ? ` · ${hallById.get(l.hallId)?.name}` : ""}</div>)}</div>}
                </div>
              );
            })}
          </div>
        </aside>
        )}

        <section className="sch-cal">
          <div className="sch-tabs">
            {p.days.map((d) => (
              <button key={d.key} type="button" className={`sch-tab${day === d.key ? " on" : ""}`} onClick={() => setDay(d.key)}>
                {d.label} <span className="c">{dayCount(d.key)}</span>
              </button>
            ))}
            <span style={{ flex: 1 }} />
            <div className="sch-seg">
              <button type="button" className={view === "coach" ? "on" : ""} onClick={() => setView("coach")}>ლექტორები</button>
              <button type="button" className={view === "hall" ? "on" : ""} onClick={() => setView("hall")}>დარბაზები</button>
            </div>
          </div>
          {cols.length === 0 ? (
            <div className="sch-empty" style={{ padding: 60 }}>{view === "hall" ? "დარბაზი ჯერ არ არის დამატებული — დაამატეთ ქვემოთ „დარბაზები“ ბლოკში." : "ლექტორი არ არის დამატებული."}</div>
          ) : (
            <div className="sch-scroller">
              <div className="sch-gridwrap">
                <div className="sch-head" style={{ gridTemplateColumns: gridCols }}>
                  <div />
                  {cols.map((c) => (
                    <div key={c.key}><div className="sch-lh"><span className="dot" style={{ background: c.color }} /><div><b>{c.name}</b><span>{c.sub}{c.sub && " · "}{lessons.filter((l) => l.day === day && (view === "coach" ? l.coachId : l.hallId) === c.key).length} გაკვ.</span></div></div></div>
                  ))}
                </div>
                <div className="sch-body" style={{ gridTemplateColumns: gridCols, height: H }}>
                  <div className="sch-gutter">{lines.filter((m) => m % 60 === 0).map((m) => <span key={m} style={{ top: (m - startMin) * PPM }}>{hhmm(m)}</span>)}</div>
                  {cols.map((c) => (
                    <div key={c.key} className="sch-col" data-col={c.key} onClick={(e) => clickCol(e, c.key)} style={{ height: H }}>
                      {lines.map((m) => <div key={m} className={`sch-hl${m % 60 === 0 ? "" : m % 30 === 0 ? " half" : " q"}`} style={{ top: (m - startMin) * PPM }} />)}
                      {lessons.filter((l) => l.day === day && (view === "coach" ? l.coachId : l.hallId) === c.key).map((l) => {
                        const r = reqById.get(l.reqId);
                        const h = l.dur * PPM;
                        const col = colorOf(l);
                        return (
                          <div key={l.id} className={`sch-blk${bad.has(l.id) ? " bad" : ""}${drag?.kind === "move" && drag.id === l.id ? " lift" : ""}${focus && focus !== l.reqId ? " dim" : ""}${focus === l.reqId ? " foc" : ""}`}
                            style={{ top: (l.start - startMin) * PPM, height: h, ["--c" as string]: col }}
                            onPointerDown={(e) => {
                              if (e.button !== 0 || (e.target as HTMLElement).dataset.rz) return;
                              e.preventDefault();
                              const rect = e.currentTarget.getBoundingClientRect();
                              const sx = e.clientX, sy = e.clientY, id = l.id, grab = e.clientY - rect.top;
                              let moved = false;
                              const m = (ev: PointerEvent) => { if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 5) { moved = true; window.removeEventListener("pointermove", m); window.removeEventListener("pointerup", u); begin({ kind: "move", id, grab, x: ev.clientX, y: ev.clientY, label: r?.name ?? "" }); } };
                              const u = (ev: PointerEvent) => { window.removeEventListener("pointermove", m); window.removeEventListener("pointerup", u); if (!moved) setPop({ id, x: ev.clientX, y: ev.clientY }); };
                              window.addEventListener("pointermove", m); window.addEventListener("pointerup", u);
                            }}>
                            {bad.has(l.id) && <span className="warn">!</span>}
                            <div className="t">{hhmm(l.start)} – {hhmm(l.start + l.dur)}</div>
                            <div className="n">{r?.name}</div>
                            {r?.partner && <div className="n p">{r.partner}</div>}
                            {h >= 110 && r?.club && <div className="cl">{r.club}</div>}
                            <div className={`m${l.coachId ? "" : " none"}`}>{view === "hall" ? (lec(l.coachId) || "ლექტორი არ არის") : (l.hallId ? hallById.get(l.hallId)?.name : "")}{view === "coach" && !l.coachId ? "ლექტორი არ არის" : ""}</div>
                            <div className="rz" data-rz="1" onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); resizeBefore.current = l; begin({ kind: "resize", id: l.id }); }} />
                          </div>
                        );
                      })}
                      {prev && prev.key === c.key && drag && drag.kind !== "resize" && (
                        <div className={`sch-prev${prev.bad ? " bad" : ""}`} style={{ top: (prev.start - startMin) * PPM, height: prev.dur * PPM, ["--c" as string]: coachById.get(prev.coachId)?.color ?? "#7a1620" }}>
                          {hhmm(prev.start)} – {hhmm(prev.start + prev.dur)}{prev.bad ? " · გადაფარვა" : ""}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          <div className="sch-legend">
            <span>ბლოკის ფერი = ლექტორი</span>
            {p.coaches.map((c) => <span key={c.id}><i style={{ background: c.color }} />{c.name}</span>)}
            <span style={{ marginLeft: "auto" }}>გადაათრიეთ გადასატანად · ქვედა კიდე = ხანგრძლივობა · კლიკი = პარამეტრები</span>
          </div>
        </section>
      </div>

      {drag && drag.kind !== "resize" && <div className="sch-ghost" style={{ left: drag.x, top: drag.y }}>{drag.label}</div>}

      {popL && pop && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 899 }} onPointerDown={() => setPop(null)} />
          <div className="sch-pop" style={{ left: Math.min(pop.x + 8, (typeof window !== "undefined" ? window.innerWidth : 1200) - 280), top: Math.min(pop.y + 8, (typeof window !== "undefined" ? window.innerHeight : 800) - 400) }}>
            <h4>{reqById.get(popL.reqId)?.name}{reqById.get(popL.reqId)?.partner ? ` / ${reqById.get(popL.reqId)?.partner}` : ""}</h4>
            <p>{short(popL.day)} · {hhmm(popL.start)}–{hhmm(popL.start + popL.dur)}</p>
            <div className="lab">ხანგრძლივობა</div>
            <div className="dur">{DURS.map((d) => <button key={d} type="button" className={popL.dur === d ? "on" : ""} onClick={() => patch(popL, { dur: d })}>{d}</button>)}</div>
            <div className="lab">ლექტორი</div>
            <div className="sch-opts">{p.coaches.map((c) => <button key={c.id} type="button" className={`sch-opt${popL.coachId === c.id ? " on" : ""}`} style={{ ["--c" as string]: c.color }} onClick={() => patch(popL, { coachId: c.id })}><i />{c.name.split(" ").slice(-1)[0]}</button>)}</div>
            {p.halls.length > 0 && (<><div className="lab">დარბაზი</div>
              <div className="sch-opts">{p.halls.map((h) => <button key={h.id} type="button" className={`sch-opt${popL.hallId === h.id ? " on" : ""}`} onClick={() => patch(popL, { hallId: h.id })}>{h.name}</button>)}</div></>)}
            <div className="lab">დღე</div>
            <div className="sch-opts">{p.days.map((d) => <button key={d.key} type="button" className={`sch-opt${popL.day === d.key ? " on" : ""}`} onClick={() => patch(popL, { day: d.key })}>{d.label.split(",")[0]}</button>)}</div>
            <a className="sch-link" href={`${p.reqBase}#req-${popL.reqId}`}>მოთხოვნის დეტალები →</a>
            <button className="rm" type="button" onClick={() => unplace(popL)}>კალენდრიდან მოხსნა</button>
          </div>
        </>
      )}

      {modal && (
        <div className="sch-modalbg" onPointerDown={(e) => e.target === e.currentTarget && !busy && setModal(false)}>
          <div className="sch-modal">
            <header><h3>წერილების გაგზავნა</h3><p>თითოეულს გაეგზავნება მისი ცხრილი (PDF-ითაც). გაიგზავნება მხოლოდ ახალი ან შეცვლილი ცხრილის მქონეებზე.</p></header>
            <div className="scr">
              <h5>გაიგზავნება ({mailList.length})</h5>
              {mailList.map((r) => (
                <div key={r.id} className="sch-mrow"><div><b>{r.name}{r.partner ? ` / ${r.partner}` : ""}</b><small>{lessons.filter((l) => l.reqId === r.id).sort((a, b) => (a.day + hhmm(a.start)).localeCompare(b.day + hhmm(b.start))).map((l) => `${short(l.day)} ${hhmm(l.start)}`).join(" · ")}</small></div></div>
              ))}
              {noMail.length > 0 && (<><h5>ელფოსტა არ აქვთ ({noMail.length})</h5>{noMail.map((r) => <div key={r.id} className="sch-mrow"><div><b>{r.name}</b></div><em>გამოტოვდება</em></div>)}</>)}
            </div>
            <footer><button className="sch-btn" disabled={busy} onClick={() => setModal(false)}>გაუქმება</button><button className="sch-btn pri" disabled={busy} onClick={send}>{busy ? "იგზავნება…" : `გაგზავნა (${mailList.length})`}</button></footer>
          </div>
        </div>
      )}
      {toast && <div className="sch-toast">{toast}</div>}
      {mounted && printScope !== null && createPortal(<PrintView />, document.body)}
    </div>
  );
}
