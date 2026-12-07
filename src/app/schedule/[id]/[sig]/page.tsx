import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { KIND_LABELS, dayKey, fmtDay, fmtTime } from "@/lib/seminars";
import { verifyScheduleSig } from "@/lib/seminar-share";

export const dynamic = "force-dynamic";
export const metadata = { title: "სემინარის განრიგი", robots: { index: false, follow: false, nocache: true } };

const WD = ["კვი", "ორშ", "სამ", "ოთხ", "ხუთ", "პარ", "შაბ"];
const MON = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];
// "YYYY-MM-DD" → "პარ 22 იან"
const shortDay = (k: string) => { const d = new Date(`${k}T12:00:00Z`); return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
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

export default async function SchedulePage({
  params, searchParams,
}: {
  params: Promise<{ id: string; sig: string }>;
  searchParams: Promise<{ tab?: string; day?: string; view?: string }>;
}) {
  const { id, sig } = await params;
  const sp = await searchParams;
  if (!verifyScheduleSig(id, sig)) notFound();
  const s = await db.seminar.findUnique({
    where: { id },
    include: {
      sessions: { include: { coach: true, coach2: true }, orderBy: { startsAt: "asc" } },
      requests: { where: { status: { notIn: ["DECLINED", "CANCELLED"] } }, include: { coach: true, lessonSlots: { include: { coach: true, hall: true }, orderBy: { startsAt: "asc" } } } },
    },
  });
  if (!s) notFound();
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "program";
  const view = sp.view === "cal" ? "cal" : "list";
  
  const program: Item[] = s.sessions.filter((x) => x.kind !== "QUALIFICATION_EXAM").map((x) => ({ id: x.id, start: x.startsAt, end: x.endsAt, title: x.title, sub: KIND_LABELS[x.kind], lecturer: [x.coach?.name, x.coach2?.name].filter(Boolean).join(" · "), place: x.room ?? "", lects: [x.coach?.name, x.coach2?.name].filter(Boolean) as string[], type: "sem" as const }));
  const exams: Item[] = s.sessions.filter((x) => x.kind === "QUALIFICATION_EXAM").map((x) => ({ id: x.id, start: x.startsAt, end: x.endsAt, title: x.title, sub: KIND_LABELS[x.kind], lecturer: [x.coach?.name, x.coach2?.name].filter(Boolean).join(" · "), place: x.room ?? "", lects: [x.room || "გამოცდა"], type: "exam" as const }));
  const individual: Item[] = s.requests.flatMap((r) =>
    r.lessonSlots.map((l) => ({ id: l.id, start: l.startsAt, end: l.endsAt, title: [r.fullName, r.partnerName].filter(Boolean).join(" / "), sub: r.clubName ?? "", lecturer: (l.coach ?? r.coach)?.name ?? "", place: l.hall?.name ?? "", lects: [(l.coach ?? r.coach)?.name ?? ""].filter(Boolean), type: "ind" as const })),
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
  const href = (o: { tab?: string; day?: string; view?: string }) => {
    const u = new URLSearchParams();
    u.set("tab", o.tab ?? tab);
    u.set("view", o.view ?? view);
    const d = o.day ?? (o.view ? "" : day); if (d) u.set("day", d);
    return `?${u.toString()}`;
  };

  return (
    <main className={`mx-auto ${view === "cal" ? "max-w-6xl" : "max-w-4xl"} space-y-5 px-4 py-6 md:py-10`}>
      <div className="rounded-2xl bg-gradient-to-br from-[#8a1a26] via-[#5e0f18] to-[#2a0709] p-5 text-white shadow-lg md:p-7">
        <p className="text-xs uppercase tracking-widest text-white/60">GNDSF · განრიგი</p>
        <h1 className="mt-1 text-xl font-bold leading-tight md:text-2xl">{s.title}</h1>
        <p className="mt-1 text-sm text-white/75">{s.city} · {fmtDay(s.startDate)} – {fmtDay(s.endDate)}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <nav className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map(([k, l]) => (
            <a key={k} href={href({ tab: k })} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium md:px-4 ${tab === k ? "bg-white text-[#7a1620] shadow-sm" : "text-neutral-500"}`}>
              {l}<span className="rounded-full bg-neutral-200/70 px-1.5 text-[11px]">{{ program, individual, exams }[k].length}</span>
            </a>
          ))}
        </nav>

        {allDays.length > 1 && (
          <div className="flex min-w-0 max-w-full gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {view !== "cal" && <a href={href({ day: "" })} className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium ${!day ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 bg-white text-neutral-700"}`}>ყველა</a>}
            {allDays.map((d) => (
              <a key={d} href={href({ day: d })} className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium ${day === d ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 bg-white text-neutral-700"}`}>{shortDay(d)}</a>
            ))}
          </div>
        )}

        <div className="grid w-full grid-cols-2 rounded-xl border border-neutral-200 bg-white p-1 text-center text-sm font-semibold shadow-sm md:ml-auto md:inline-flex md:w-auto">
          <a href={href({ view: "list" })} className={`rounded-md px-4 py-1.5 ${view === "list" ? "bg-[#7a1620] text-white" : "text-neutral-600"}`}>☰ სია</a>
          <a href={href({ view: "cal" })} className={`rounded-md px-4 py-1.5 ${view === "cal" ? "bg-[#7a1620] text-white" : "text-neutral-600"}`}>▦ კალენდარი</a>
        </div>
      </div>

            {view === "cal" && (() => {
        const list = shown;
        if (!list.length) return <p className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">ამ დღეს განრიგი ჯერ არ არის გამოქვეყნებული.</p>;
        const cols = [...new Set(list.flatMap((x) => (x.lects.length ? x.lects : ["საერთო"])))];
        const lo = Math.min(9 * 60, Math.floor(Math.min(...list.map((x) => mins(x.start))) / 60) * 60);
        const hi = Math.max(24 * 60, Math.ceil(Math.max(...list.map((x) => mins(x.end))) / 60) * 60);
        const ppm = 1.1, W = 170;
        const hours = Array.from({ length: (hi - lo) / 60 + 1 }, (_, i) => lo + i * 60);
        return (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
            <div style={{ minWidth: 56 + cols.length * W }}>
              <div className="flex border-b border-neutral-200 bg-neutral-50 text-xs font-semibold">
                <div style={{ width: 56 }} className="shrink-0" />
                {cols.map((c, i) => <div key={c} style={{ minWidth: W, borderTop: `3px solid ${COLORS[i % COLORS.length]}` }} className="flex-1 border-l border-neutral-200 px-3 py-3 text-sm font-bold text-neutral-800">{c}</div>)}
              </div>
              <div className="relative flex" style={{ height: (hi - lo) * ppm }}>
                <div style={{ width: 56 }} className="relative shrink-0">
                  {hours.map((h) => <div key={h} className="absolute right-2 -translate-y-1.5 bg-white px-0.5 text-[11px] text-neutral-400" style={{ top: (h - lo) * ppm }}>{String((h / 60) % 24).padStart(2, "0")}:00</div>)}
                </div>
                {cols.map((c, ci) => (
                  <div key={c} style={{ minWidth: W }} className="relative flex-1 border-l border-neutral-200">
                    {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-neutral-100" style={{ top: (h - lo) * ppm }} />)}
                    {lanes(list.filter((x) => (x.lects.length ? x.lects : ["საერთო"]).includes(c))).map(({ x, lane, n }) => {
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

      {view !== "cal" && days.length === 0 && <p className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">განრიგი ჯერ არ არის გამოქვეყნებული.</p>}
      {view !== "cal" && days.map((d) => {
        const list = items.filter((x) => dayKey(x.start) === d);
        return (
          <section key={d} className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#7a1620]">{fmtDay(list[0].start)}</h2>
            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
              {list.map((x) => (
                <div key={x.id} className="flex gap-4 border-b border-neutral-100 px-4 py-3 last:border-0">
                  <div className="w-24 shrink-0 text-sm font-semibold tabular-nums text-[#7a1620]">{fmtTime(x.start)}–{fmtTime(x.end)}</div>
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
