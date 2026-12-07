import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { KIND_LABELS, dayKey, fmtDay, fmtTime } from "@/lib/seminars";
import { verifyScheduleSig } from "@/lib/seminar-share";

export const dynamic = "force-dynamic";
export const metadata = { title: "სემინარის განრიგი", robots: { index: false, follow: false, nocache: true } };

const TABS = [["all", "ყველა"], ["program", "სემინარები"], ["individual", "ინდივიდუალურები"], ["exams", "გამოცდები"]] as const;
type Item = { id: string; start: Date; end: Date; title: string; sub: string; lecturer: string; place: string; lects: string[]; type: "sem" | "ind" | "exam" };
const mins = (d: Date) => { const [h, m] = fmtTime(d).split(":").map(Number); return h * 60 + m; };
const COLORS = ["#8a1a26", "#b8651b", "#1f5f99", "#2f7d4f", "#6b3fa0", "#a1447a", "#3b7f86", "#8a7a1a"];

export default async function SchedulePage({
  params, searchParams,
}: {
  params: Promise<{ id: string; sig: string }>;
  searchParams: Promise<{ tab?: string; q?: string; day?: string; view?: string }>;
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
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "all";
  const view = sp.view === "cal" ? "cal" : "list";
  const q = (sp.q ?? "").trim().toLowerCase();

  const program: Item[] = s.sessions.filter((x) => x.kind !== "QUALIFICATION_EXAM").map((x) => ({ id: x.id, start: x.startsAt, end: x.endsAt, title: x.title, sub: KIND_LABELS[x.kind], lecturer: [x.coach?.name, x.coach2?.name].filter(Boolean).join(" · "), place: x.room ?? "", lects: [x.coach?.name, x.coach2?.name].filter(Boolean) as string[], type: "sem" as const }));
  const exams: Item[] = s.sessions.filter((x) => x.kind === "QUALIFICATION_EXAM").map((x) => ({ id: x.id, start: x.startsAt, end: x.endsAt, title: x.title, sub: KIND_LABELS[x.kind], lecturer: [x.coach?.name, x.coach2?.name].filter(Boolean).join(" · "), place: x.room ?? "", lects: [x.room || "გამოცდა"], type: "exam" as const }));
  const individual: Item[] = s.requests.flatMap((r) =>
    r.lessonSlots.map((l) => ({ id: l.id, start: l.startsAt, end: l.endsAt, title: [r.fullName, r.partnerName].filter(Boolean).join(" / "), sub: r.clubName ?? "", lecturer: (l.coach ?? r.coach)?.name ?? "", place: l.hall?.name ?? "", lects: [(l.coach ?? r.coach)?.name ?? ""].filter(Boolean), type: "ind" as const })),
  ).sort((a, b) => a.start.getTime() - b.start.getTime());

  const everything = [...program, ...individual, ...exams].sort((a, b) => a.start.getTime() - b.start.getTime());
  const all = { all: everything, program, individual, exams }[tab as "all" | "program" | "individual" | "exams"];
  const items = all.filter((x) => !q || `${x.title} ${x.sub} ${x.lecturer} ${x.place}`.toLowerCase().includes(q));
  const allDays = [...new Set(all.map((x) => dayKey(x.start)))].sort();
  const day = allDays.includes(sp.day ?? "") ? sp.day! : view === "cal" ? (allDays[0] ?? "") : "";
  const shown = day ? items.filter((x) => dayKey(x.start) === day) : items;
  const days = [...new Set(shown.map((x) => dayKey(x.start)))];
  const href = (o: { tab?: string; day?: string; view?: string }) => {
    const u = new URLSearchParams();
    u.set("tab", o.tab ?? tab);
    u.set("view", o.view ?? view);
    const d = o.day ?? (o.view ? "" : day); if (d) u.set("day", d);
    if (sp.q) u.set("q", sp.q);
    return `?${u.toString()}`;
  };

  return (
    <main className={`mx-auto ${view === "cal" ? "max-w-6xl" : "max-w-4xl"} space-y-5 px-4 py-6 md:py-10`}>
      <div className="rounded-2xl bg-gradient-to-br from-[#8a1a26] via-[#5e0f18] to-[#2a0709] p-5 text-white shadow-lg md:p-7">
        <p className="text-xs uppercase tracking-widest text-white/60">GNDSF · განრიგი</p>
        <h1 className="mt-1 text-xl font-bold leading-tight md:text-2xl">{s.title}</h1>
        <p className="mt-1 text-sm text-white/75">{s.city} · {fmtDay(s.startDate)} – {fmtDay(s.endDate)}</p>
      </div>

      <nav className="flex gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1">
        {TABS.map(([k, l]) => (
          <a key={k} href={href({ tab: k })} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium ${tab === k ? "bg-white text-[#7a1620] shadow-sm" : "text-neutral-500"}`}>
            {l}<span className="rounded-full bg-neutral-200/70 px-1.5 text-[11px]">{{ all: everything, program, individual, exams }[k].length}</span>
          </a>
        ))}
      </nav>

      {allDays.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {view !== "cal" && <a href={href({ day: "" })} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${!day ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 bg-white text-neutral-700"}`}>ყველა დღე</a>}
          {allDays.map((d) => {
            const first = all.find((x) => dayKey(x.start) === d)!;
            return <a key={d} href={href({ day: d })} className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium ${day === d ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 bg-white text-neutral-700"}`}>{fmtDay(first.start)}</a>;
          })}
        </div>
      )}

      <div className="inline-flex rounded-lg border border-neutral-300 bg-white p-0.5 text-sm font-medium">
        <a href={href({ view: "list" })} className={`rounded-md px-4 py-1.5 ${view === "list" ? "bg-[#7a1620] text-white" : "text-neutral-600"}`}>☰ სია</a>
        <a href={href({ view: "cal" })} className={`rounded-md px-4 py-1.5 ${view === "cal" ? "bg-[#7a1620] text-white" : "text-neutral-600"}`}>▦ კალენდარი</a>
      </div>

      <form className="flex gap-2">
        <input type="hidden" name="tab" value={tab} />
        <input type="hidden" name="view" value={view} />
        {day && <input type="hidden" name="day" value={day} />}
        <input name="q" defaultValue={sp.q ?? ""} placeholder={tab === "individual" ? "მოძებნეთ თქვენი სახელი ან სტუდია" : "ძებნა"} className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm" />
        <button className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white">ძებნა</button>
      </form>

            {view === "cal" && (() => {
        const list = shown;
        if (!list.length) return <p className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">განრიგი ჯერ არ არის გამოქვეყნებული.</p>;
        const cols = [...new Set(list.flatMap((x) => (x.lects.length ? x.lects : ["საერთო"])))];
        const lo = Math.floor(Math.min(...list.map((x) => mins(x.start))) / 60) * 60;
        const hi = Math.ceil(Math.max(...list.map((x) => mins(x.end))) / 60) * 60;
        const ppm = 1.15, W = 150;
        const hours = Array.from({ length: (hi - lo) / 60 + 1 }, (_, i) => lo + i * 60);
        return (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm">
            <div style={{ minWidth: 52 + cols.length * W }}>
              <div className="flex border-b border-neutral-200 bg-neutral-50 text-xs font-semibold">
                <div style={{ width: 52 }} />
                {cols.map((c, i) => <div key={c} style={{ width: W, borderLeft: `3px solid ${COLORS[i % COLORS.length]}` }} className="px-2 py-2.5">{c}</div>)}
              </div>
              <div className="relative flex" style={{ height: (hi - lo) * ppm }}>
                <div style={{ width: 52 }} className="relative shrink-0">
                  {hours.map((h) => <div key={h} className="absolute right-2 -translate-y-1.5 text-[11px] text-neutral-400" style={{ top: (h - lo) * ppm }}>{String(h / 60).padStart(2, "0")}:00</div>)}
                </div>
                {cols.map((c, ci) => (
                  <div key={c} style={{ width: W }} className="relative border-l border-neutral-100">
                    {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-neutral-100" style={{ top: (h - lo) * ppm }} />)}
                    {list.filter((x) => (x.lects.length ? x.lects : ["საერთო"]).includes(c)).map((x) => {
                      const col = x.type === "exam" ? "#444" : COLORS[ci % COLORS.length];
                      return (
                        <div key={x.id + c} className="absolute inset-x-1 overflow-hidden rounded-md border px-1.5 py-1 text-[11px] leading-tight" style={{ top: (mins(x.start) - lo) * ppm + 1, height: (mins(x.end) - mins(x.start)) * ppm - 2, background: `${col}1a`, borderColor: col, borderLeftWidth: 4 }}>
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
