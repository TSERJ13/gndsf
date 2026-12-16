"use client";

import { useRef, useState, type MutableRefObject } from "react";
import { useT } from "@/lib/i18n/client";

export type GCol = { key: string; name: string; sub?: string; color: string };
export type GItem = {
  id: string; colKey: string; start: number; dur: number; color: string;
  variant: "ind" | "sem" | "exam"; lines: string[]; sub?: string; meta?: string;
  bad?: boolean; why?: string; dim?: boolean; foc?: boolean;
};
export type GridApi = { begin: (e: React.PointerEvent, payload: unknown, label: string, dur: number) => void };
type Prev = { colKey: string; start: number; dur: number; bad: boolean };

const SNAP = 15;
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// overlapping blocks of one column sit side by side
export function layoutLanes(list: { id: string; start: number; dur: number }[]) {
  const sorted = [...list].sort((a, b) => a.start - b.start || b.dur - a.dur);
  const out = new Map<string, { lane: number; n: number }>();
  let cluster: string[] = [], end = -1, laneEnd: number[] = [];
  const flush = () => { const n = Math.max(1, ...cluster.map((c) => out.get(c)!.lane + 1)); cluster.forEach((c) => (out.get(c)!.n = n)); cluster = []; laneEnd = []; };
  for (const x of sorted) {
    if (cluster.length && x.start >= end) { flush(); end = -1; }
    let l = laneEnd.findIndex((e) => e <= x.start); if (l < 0) l = laneEnd.length;
    laneEnd[l] = x.start + x.dur; out.set(x.id, { lane: l, n: 1 }); cluster.push(x.id); end = Math.max(end, x.start + x.dur);
  }
  flush();
  return out;
}

type Props = {
  cols: GCol[]; items: GItem[]; startMin: number; endMin: number; ppm?: number;
  apiRef: MutableRefObject<GridApi | null>;
  check: (q: { id: string | null; colKey: string; start: number; dur: number; payload?: unknown }) => boolean;
  onMove: (id: string, colKey: string, start: number) => void;
  onResize: (id: string, dur: number) => void;
  onOpen: (id: string, x: number, y: number) => void;
  onRemove: (id: string) => void;
  onDropNew: (payload: unknown, colKey: string, start: number) => void;
  onCreate: (colKey: string, start: number, dur: number) => void;
  empty?: string;
};

export default function TimeGrid(p: Props) {
  const t = useT();
  const ppm = p.ppm ?? 1.8;
  const H = (p.endMin - p.startMin) * ppm;
  const [ghost, setGhost] = useState<{ x: number; y: number; label: string } | null>(null);
  const [prev, setPrev] = useState<Prev | null>(null);
  const [lift, setLift] = useState<string | null>(null);
  const [rz, setRz] = useState<{ id: string; dur: number } | null>(null);
  const pr = useRef(p); pr.current = p;
  const prevRef = useRef<Prev | null>(null);

  const snap = (v: number) => Math.round(v / SNAP) * SNAP;
  const colAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-col]") ?? null;
  const setP = (v: Prev | null) => { prevRef.current = v; setPrev(v); };
  const listen = (mv: (e: PointerEvent) => void, up: (e: PointerEvent) => void) => {
    const u = (e: PointerEvent) => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", u); up(e); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", u);
  };

  const target = (x: number, y: number, grab: number, dur: number, id: string | null, payload?: unknown): Prev | null => {
    const el = colAt(x, y); if (!el) return null;
    const rect = el.getBoundingClientRect(), q = pr.current;
    const start = Math.min(q.endMin - dur, Math.max(q.startMin, snap(q.startMin + (y - rect.top - grab) / ppm)));
    const colKey = el.dataset.col ?? "";
    return { colKey, start, dur, bad: q.check({ id, colKey, start, dur, payload }) };
  };

  // new block dragged in from a side panel
  p.apiRef.current = {
    begin: (e, payload, label, dur) => {
      if (e.button !== 0) return; e.preventDefault();
      setGhost({ x: e.clientX, y: e.clientY, label });
      listen(
        (ev) => { setGhost({ x: ev.clientX, y: ev.clientY, label }); setP(target(ev.clientX, ev.clientY, 12, dur, null, payload)); },
        () => { const tx = prevRef.current; setGhost(null); setP(null); if (tx) pr.current.onDropNew(payload, tx.colKey, tx.start); },
      );
    },
  };

  const startBlock = (e: React.PointerEvent<HTMLDivElement>, it: GItem) => {
    if (e.button !== 0 || (e.target as HTMLElement).dataset.rz || (e.target as HTMLElement).dataset.x) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY, grab = e.clientY - rect.top;
    let moved = false;
    const mv = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 5) { moved = true; setLift(it.id); }
      if (moved) { setGhost({ x: ev.clientX, y: ev.clientY, label: it.lines[0] ?? "" }); setP(target(ev.clientX, ev.clientY, grab, it.dur, it.id)); }
    };
    listen(mv, (ev) => {
      const tx = prevRef.current; setGhost(null); setP(null); setLift(null);
      if (!moved) pr.current.onOpen(it.id, ev.clientX, ev.clientY);
      else if (tx) pr.current.onMove(it.id, tx.colKey, tx.start);
    });
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>, it: GItem) => {
    e.preventDefault(); e.stopPropagation();
    const top = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect().top;
    let cur = it.dur;
    setRz({ id: it.id, dur: cur });
    listen(
      (ev) => { cur = Math.min(600, Math.max(15, snap((ev.clientY - top) / ppm))); setRz({ id: it.id, dur: cur }); },
      () => { setRz(null); if (cur !== it.dur) pr.current.onResize(it.id, cur); },
    );
  };

  const startRange = (e: React.PointerEvent<HTMLDivElement>, colKey: string) => {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect(), q = pr.current;
    const at = (y: number) => Math.min(q.endMin, Math.max(q.startMin, snap(q.startMin + (y - rect.top) / ppm)));
    const a = at(e.clientY), sy = e.clientY; let moved = false;
    listen(
      (ev) => {
        if (!moved && Math.abs(ev.clientY - sy) > 6) moved = true;
        if (!moved) return;
        const b = at(ev.clientY), s = Math.min(a, b), d = Math.max(15, Math.abs(b - a));
        setP({ colKey, start: s, dur: d, bad: false });
      },
      () => { const tx = prevRef.current; setP(null); if (moved && tx) pr.current.onCreate(colKey, tx.start, tx.dur); else pr.current.onCreate(colKey, Math.min(q.endMin - 15, a), 0); },
    );
  };

  const hours: number[] = []; for (let m = p.startMin; m <= p.endMin; m += 60) hours.push(m);
  const grid = `56px repeat(${Math.max(p.cols.length, 1)}, minmax(170px, 1fr))`;

  if (p.cols.length === 0) return <div className="cal-empty">{p.empty ?? t("სვეტები არ არის")}</div>;
  return (
    <div className="cal-scroll">
      <div className="cal-grid">
        <div className="cal-head" style={{ gridTemplateColumns: grid }}>
          <div />
          {p.cols.map((c) => (
            <div key={c.key} className="cal-colhead"><i style={{ background: c.color }} /><div><b>{c.name}</b>{c.sub && <span>{c.sub}</span>}</div></div>
          ))}
        </div>
        <div className="cal-body" style={{ gridTemplateColumns: grid, height: H }}>
          <div className="cal-gutter">{hours.map((m) => <span key={m} style={{ top: (m - p.startMin) * ppm }}>{hhmm(m)}</span>)}</div>
          {p.cols.map((c) => {
            const mine = p.items.filter((i) => i.colKey === c.key);
            const ln = layoutLanes(mine.map((i) => ({ id: i.id, start: i.start, dur: rz?.id === i.id ? rz.dur : i.dur })));
            return (
              <div key={c.key} className="cal-col" data-col={c.key} style={{ height: H }} onPointerDown={(e) => startRange(e, c.key)}>
                {hours.map((m) => <div key={m} className="cal-hl" style={{ top: (m - p.startMin) * ppm }} />)}
                {hours.slice(0, -1).map((m) => <div key={`h${m}`} className="cal-hl half" style={{ top: (m + 30 - p.startMin) * ppm }} />)}
                {mine.map((it) => {
                  const dur = rz?.id === it.id ? rz.dur : it.dur;
                  const { lane, n } = ln.get(it.id)!;
                  return (
                    <div key={it.id} data-id={it.id.split("~")[0]} className={`cal-blk v-${it.variant}${it.bad ? " bad" : ""}${it.dim ? " dim" : ""}${it.foc ? " foc" : ""}${lift === it.id ? " lift" : ""}`}
                      style={{ top: (it.start - p.startMin) * ppm, height: dur * ppm - 2, left: `calc(${(lane / n) * 100}% + 3px)`, width: `calc(${100 / n}% - 6px)`, ["--c" as string]: it.color }}
                      onPointerDown={(e) => startBlock(e, it)}>
                      <div className="cal-t">{hhmm(it.start)}–{hhmm(it.start + dur)}{it.bad && <em>!</em>}</div>
                      {it.lines.map((l, i) => <div key={i} className="cal-n">{l}</div>)}
                      {it.sub && dur * ppm > 96 && <div className="cal-s">{it.sub}</div>}
                      {it.meta && <div className="cal-m">{it.meta}</div>}
                      {it.bad && it.why && <div className="cal-w">⚠ {it.why}</div>}
                      <button type="button" className="cal-x" data-x="1" title={t("წაშლა")} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); pr.current.onRemove(it.id); }}>×</button>
                      <div className="cal-rz" data-rz="1" onPointerDown={(e) => startResize(e, it)} />
                    </div>
                  );
                })}
                {prev && prev.colKey === c.key && (
                  <div className={`cal-prev${prev.bad ? " bad" : ""}`} style={{ top: (prev.start - p.startMin) * ppm, height: prev.dur * ppm - 2 }}>
                    {hhmm(prev.start)}–{hhmm(prev.start + prev.dur)}{prev.bad ? t(" · გადაფარვა") : ""}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {ghost && <div className="cal-ghost" style={{ left: ghost.x, top: ghost.y }}>{ghost.label}</div>}
    </div>
  );
}
