"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import "./scheduler.css";

export type SSession = { id: string; title: string; kind: string; day: string; start: number; dur: number; coachId: string; room: string; sub: string };
type Props = { days: { key: string; label: string }[]; coaches: { id: string; name: string; color: string }[]; sessions: SSession[]; title: string };

const PPM = 1.6;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// Read-only timeline of the seminar programme (group classes, exams): one column per lecturer.
export default function SessionsCalendar({ days, coaches, sessions, title }: Props) {
  const [day, setDay] = useState(days[0]?.key ?? "");
  const [scope, setScope] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const startMin = useMemo(() => Math.min(9 * 60, ...sessions.map((s) => Math.floor(s.start / 60) * 60)), [sessions]);
  const endMin = useMemo(() => Math.max(20 * 60, ...sessions.map((s) => Math.ceil((s.start + s.dur) / 60) * 60)), [sessions]);
  const H = (endMin - startMin) * PPM;
  const hasNone = sessions.some((s) => s.day === day && !s.coachId);
  const cols = [...coaches.map((c) => ({ key: c.id, name: c.name, color: c.color })), ...(hasNone ? [{ key: "", name: "საერთო", color: "#9b938b" }] : [])];
  const colorOf = (id: string) => coaches.find((c) => c.id === id)?.color ?? "#7a1620";
  const lines: number[] = []; for (let m = startMin; m <= endMin; m += 30) lines.push(m);
  const grid = `60px repeat(${Math.max(cols.length, 1)}, minmax(190px, 1fr))`;
  const print = (k: string) => { setScope(k); setTimeout(() => { window.print(); setScope(null); }, 80); };
  const pd = scope === null ? [] : scope === "all" ? days : days.filter((d) => d.key === scope);

  return (
    <div className="sch">
      <div className="sch-top">
        <div className="sch-bar"><span className="sch-pill">{sessions.length} სესია პროგრამაში</span></div>
        <div className="sch-bar">
          <button className="sch-send ghost" onClick={() => print(day)}>🖨 ეს დღე</button>
          <button className="sch-send ghost" onClick={() => print("all")}>🖨 ყველა დღე</button>
        </div>
      </div>
      <section className="sch-cal">
        <div className="sch-tabs">
          {days.map((d) => <button key={d.key} className={`sch-tab${day === d.key ? " on" : ""}`} onClick={() => setDay(d.key)}>{d.label} <span className="c">{sessions.filter((s) => s.day === d.key).length}</span></button>)}
        </div>
        {sessions.length === 0 ? <div className="sch-empty" style={{ padding: 60 }}>პროგრამაში სესია ჯერ არ არის დამატებული.</div> : (
          <div className="sch-scroller"><div className="sch-gridwrap">
            <div className="sch-head" style={{ gridTemplateColumns: grid }}><div />{cols.map((c) => <div key={c.key}><div className="sch-lh"><span className="dot" style={{ background: c.color }} /><div><b>{c.name}</b><span>{sessions.filter((s) => s.day === day && s.coachId === c.key).length} სესია</span></div></div></div>)}</div>
            <div className="sch-body" style={{ gridTemplateColumns: grid, height: H }}>
              <div className="sch-gutter">{lines.filter((m) => m % 60 === 0).map((m) => <span key={m} style={{ top: (m - startMin) * PPM }}>{hhmm(m)}</span>)}</div>
              {cols.map((c) => (
                <div key={c.key} className="sch-col" style={{ height: H, cursor: "default" }}>
                  {lines.map((m) => <div key={m} className={`sch-hl${m % 60 === 0 ? "" : " half"}`} style={{ top: (m - startMin) * PPM }} />)}
                  {sessions.filter((s) => s.day === day && s.coachId === c.key).map((s) => (
                    <div key={s.id} className="sch-blk" style={{ top: (s.start - startMin) * PPM, height: s.dur * PPM, cursor: "default", ["--c" as string]: colorOf(s.coachId) }}>
                      <div className="t">{hhmm(s.start)} – {hhmm(s.start + s.dur)}</div>
                      <div className="n">{s.title}</div>
                      {s.sub && <div className="cl">{s.sub}</div>}
                      {s.room && <div className="m">{s.room}</div>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div></div>
        )}
      </section>
      {mounted && scope !== null && createPortal(
        <div className="sch-print-root">
          <h1>{title}</h1>
          {pd.map((d) => {
            const ls = sessions.filter((s) => s.day === d.key).sort((a, b) => a.start - b.start);
            if (!ls.length) return null;
            return (
              <section key={d.key}><h2>{d.label}</h2>
                <table><thead><tr><th>დრო</th><th>სესია</th><th>ლექტორი</th><th>დარბაზი</th></tr></thead>
                  <tbody>{ls.map((s) => <tr key={s.id}><td className="tm">{hhmm(s.start)}–{hhmm(s.start + s.dur)}</td><td><b>{s.title}</b>{s.sub && <div>{s.sub}</div>}</td><td>{coaches.find((c) => c.id === s.coachId)?.name ?? ""}</td><td>{s.room}</td></tr>)}</tbody></table>
              </section>
            );
          })}
        </div>, document.body)}
    </div>
  );
}
