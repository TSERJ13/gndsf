import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { KIND_LABELS, dayKey, fmtDay, fmtTime } from "@/lib/seminars";
import Toolbar from "./Toolbar";
import { getT } from "@/lib/i18n/server";


const WD = ["კვი", "ორშ", "სამ", "ოთხ", "ხუთ", "პარ", "შაბ"];
const MON = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];
// "YYYY-MM-DD" → "პარ 22 იან"
const shortDay = (k: string, tr: (s: string) => string = (s) => s) => { const d = new Date(`${k}T12:00:00Z`); return `${tr(WD[d.getUTCDay()])} ${d.getUTCDate()} ${tr(MON[d.getUTCMonth()])}`; };
const TABS = [["program", "სემინარები"], ["individual", "ინდივიდუალურები"], ["exams", "გამოცდები"]] as const;
type Item = { id: string; start: Date; end: Date; title: string; sub: string; lecturer: string; place: string; lects: string[]; type: "sem" | "ind" | "exam" };
const mins = (d: Date) => { const [h, m] = fmtTime(d).split(":").map(Number); return h * 60 + m; };
function lanes<T extends { start: Date; end: Date }>(xs: T[]) {
  const sorted = [...xs].sort((a, b) => mins(a.start) - mins(b.start) || mins(b.end) - mins(a.end));
  const out: { x: T; lane: number; n: number }[] = [];
  let cluster: { x: T; lane: number; n: number }[] = [], ends: number[] = [], cEnd = -1;
  const flush = () => { cluster.forEach((c) => (c.n = ends.length)); out.push(...cluster); cluster = []; ends = []; };
  for (const x of sorted) {
    if (mins(x.start) >= cEnd && cluster.length) flush();
    let l = ends.findIndex((e) => e <= mins(x.start)); if (l < 0) { l = ends.length; ends.push(0); }
    ends[l] = mins(x.end); cEnd = Math.max(cEnd, mins(x.end)); cluster.push({ x, lane: l, n: 1 });
  }
  flush();
  return out;
}
const COLORS = ["#8a1a26", "#b8651b", "#1f5f99", "#2f7d4f", "#6b3fa0", "#a1447a", "#3b7f86", "#8a7a1a"];

// Shared by the secret link (/schedule/{id}/{sig}, shows participant names) and the
// public /seminars/{slug}/calendar page (no participant names).
export default async function ScheduleView({
  where, sp, showNames,
}: {
  where: Prisma.SeminarWhereUniqueInput;
  sp: { tab?: string; day?: string; view?: string };
  showNames: boolean;
}) {
  const t = await getT();
  const s = await db.seminar.findUnique({
    where,
    include: {
      sessions: { include: { coach: true, coach2: true }, orderBy: { startsAt: "asc" } },
      requests: { where: { status: { notIn: ["DECLINED", "CANCELLED"] } }, include: { coach: true, lessonSlots: { include: { coach: true, hall: true }, orderBy: { startsAt: "asc" } } } },
    },
  });
  if (!s) notFound();
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "program";
  const view = sp.view === "cal" ? "cal" : "list";
  
  const program: Item[] = s.sessions.filter((x) => x.kind !== "QUALIFICATION_EXAM").map((x) => ({ id: x.id, start: x.startsAt, end: x.endsAt, title: x.title, sub: t(KIND_LABELS[x.kind]), lecturer: [x.coach?.name, x.coach2?.name].filter(Boolean).join(" · "), place: x.room ?? "", lects: [x.coach?.name, x.coach2?.name].filter(Boolean) as string[], type: "sem" as const }));
  const exams: Item[] = s.sessions.filter((x) => x.kind === "QUALIFICATION_EXAM").map((x) => ({ id: x.id, start: x.startsAt, end: x.endsAt, title: x.title, sub: t(KIND_LABELS[x.kind]), lecturer: [x.coach?.name, x.coach2?.name].filter(Boolean).join(" · "), place: x.room ?? "", lects: [x.room || t("გამოცდა")], type: "exam" as const }));
  const individual: Item[] = s.requests.flatMap((r) =>
    r.lessonSlots.map((l) => ({ id: l.id, start: l.startsAt, end: l.endsAt, title: showNames ? [r.fullName, r.partnerName].filter(Boolean).join(" / ") : t("ინდივიდუალური გაკვეთილი"), sub: showNames ? (r.clubName ?? "") : "", lecturer: (l.coach ?? r.coach)?.name ?? "", place: l.hall?.name ?? "", lects: [(l.coach ?? r.coach)?.name ?? ""].filter(Boolean), type: "ind" as const })),
  ).sort((a, b) => a.start.getTime() - b.start.getTime());

  const everything = [...program, ...individual, ...exams].sort((a, b) => a.start.getTime() - b.start.getTime());
  const all = { program, individual, exams }[tab as "program" | "individual" | "exams"];
  const items = all;
  const rangeDays: string[] = [];
  for (let d = new Date(`${dayKey(s.startDate)}T12:00:00+04:00`); dayKey(d) <= dayKey(s.endDate) && rangeDays.length < 14; d = new Date(d.getTime() + 86400000)) rangeDays.push(dayKey(d));
  const allDays = [...new Set([...rangeDays, ...everything.map((x) => dayKey(x.start))])].sort();
  const day = allDays.includes(sp.day ?? "") ? sp.day! : view === "cal" ? (allDays.find((k) => all.some((x) => dayKey(x.start) === k)) ?? allDays[0] ?? "") : "";
  const shown = day ? items.filter((x) => dayKey(x.start) === day) : items;
  const days = [...new Set(shown.map((x) => dayKey(x.start)))];
  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-5 md:space-y-5 md:py-10">
      <div className="rounded-2xl bg-gradient-to-br from-[#8a1a26] via-[#5e0f18] to-[#2a0709] p-5 text-white shadow-lg md:p-7">
        <p className="text-xs uppercase tracking-widest text-white/60">{t("GNDSF · განრიგი")}</p>
        <h1 className="mt-1 text-xl font-bold leading-tight md:text-2xl">{s.title}</h1>
        <p className="mt-1 text-sm text-white/75">{s.city} · {fmtDay(s.startDate)} – {fmtDay(s.endDate)}</p>
      </div>

      <Toolbar tab={tab} view={view} day={day} tabs={TABS.map(([k, l]) => ({ k, l, n: { program, individual, exams }[k].length }))} days={allDays.map((k) => ({ k, label: shortDay(k, t) }))} />

            {view === "cal" && (() => {
        const list = shown;
        if (!list.length) return <p className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">{t("ამ დღეს განრიგი ჯერ არ არის გამოქვეყნებული.")}</p>;
        const cols = [...new Set(list.flatMap((x) => (x.lects.length ? x.lects : [t("საერთო")])))];
        const lo = Math.min(9 * 60, Math.floor(Math.min(...list.map((x) => mins(x.start))) / 60) * 60);
        const hi = Math.max(24 * 60, Math.ceil(Math.max(...list.map((x) => mins(x.end))) / 60) * 60);
        const ppm = 1.1, W = 170;
        const hours = Array.from({ length: (hi - lo) / 60 + 1 }, (_, i) => lo + i * 60);
        return (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
            <div style={{ minWidth: 56 + cols.length * W }}>
              <div className="flex border-b border-neutral-200 bg-neutral-50 text-xs font-semibold">
                <div style={{ width: 56 }} className="sticky left-0 z-20 shrink-0 bg-neutral-50" />
                {cols.map((c, i) => <div key={c} style={{ minWidth: W, borderTop: `3px solid ${COLORS[i % COLORS.length]}` }} className="flex-1 border-l border-neutral-200 px-3 py-3 text-sm font-bold text-neutral-800">{c}</div>)}
              </div>
              <div className="relative flex" style={{ height: (hi - lo) * ppm }}>
                <div style={{ width: 56 }} className="sticky left-0 z-20 shrink-0 bg-white">
                  {hours.map((h) => <div key={h} className="absolute right-2 -translate-y-1.5 bg-white px-0.5 text-[11px] text-neutral-400" style={{ top: (h - lo) * ppm }}>{String((h / 60) % 24).padStart(2, "0")}:00</div>)}
                </div>
                {cols.map((c, ci) => (
                  <div key={c} style={{ minWidth: W }} className="relative flex-1 border-l border-neutral-200">
                    {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-neutral-100" style={{ top: (h - lo) * ppm }} />)}
                    {lanes(list.filter((x) => (x.lects.length ? x.lects : [t("საერთო")]).includes(c))).map(({ x, lane, n }) => {
                      const col = x.type === "exam" ? "#444" : COLORS[ci % COLORS.length];
                      return (
                        <div key={x.id + c} className="absolute overflow-hidden rounded-md border px-2 py-1 text-xs leading-tight shadow-sm" style={{ left: `calc(${(lane / n) * 100}% + 4px)`, width: `calc(${100 / n}% - 8px)`, top: (mins(x.start) - lo) * ppm + 1, height: (mins(x.end) - mins(x.start)) * ppm - 2, background: `${col}1a`, borderColor: col, borderLeftWidth: 4 }}>
                          <div className="font-semibold tabular-nums" style={{ color: col }}>{fmtTime(x.start)}–{fmtTime(x.end)}</div>
                          <div className="font-bold text-neutral-900">{x.title}</div>
                          {x.type === "sem" && x.lecturer && <div className="text-neutral-600">{x.lecturer}</div>}
                          {x.type === "ind" && x.sub && <div className="text-neutral-500">{x.sub}</div>}
                          {x.place && x.type !== "exam" && <div className="text-neutral-500">{x.place}</div>}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {view !== "cal" && days.length === 0 && <p className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">{t("განრიგი ჯერ არ არის გამოქვეყნებული.")}</p>}
      {view !== "cal" && days.map((d) => {
        const list = items.filter((x) => dayKey(x.start) === d);
        return (
          <section key={d} className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#7a1620]">{fmtDay(list[0].start)}</h2>
            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
              {list.map((x) => (
                <div key={x.id} className="flex gap-3 border-b border-neutral-100 px-3 py-3 last:border-0 sm:gap-4 sm:px-4">
                  <div className="w-[5.6rem] shrink-0 text-[13px] font-semibold tabular-nums text-[#7a1620] sm:w-24 sm:text-sm">{fmtTime(x.start)}–{fmtTime(x.end)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold leading-snug">{x.title}</div>
                    {x.sub && <div className="text-xs text-neutral-500">{x.sub}</div>}
                    {(x.lecturer || x.place) && <div className="mt-0.5 text-sm text-neutral-700">{[x.lecturer, x.place].filter(Boolean).join(" · ")}</div>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}
