import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { KIND_LABELS, dayKey, fmtDay, fmtTime } from "@/lib/seminars";
import { verifyScheduleSig } from "@/lib/seminar-share";

export const dynamic = "force-dynamic";
export const metadata = { title: "სემინარის განრიგი", robots: { index: false, follow: false, nocache: true } };

const TABS = [["program", "სემინარები"], ["individual", "ინდივიდუალურები"], ["exams", "გამოცდები"]] as const;
type Item = { id: string; start: Date; end: Date; title: string; sub: string; lecturer: string; place: string };

export default async function SchedulePage({
  params, searchParams,
}: {
  params: Promise<{ id: string; sig: string }>;
  searchParams: Promise<{ tab?: string; q?: string; day?: string }>;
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
  const q = (sp.q ?? "").trim().toLowerCase();

  const program: Item[] = s.sessions.filter((x) => x.kind !== "QUALIFICATION_EXAM").map((x) => ({ id: x.id, start: x.startsAt, end: x.endsAt, title: x.title, sub: KIND_LABELS[x.kind], lecturer: [x.coach?.name, x.coach2?.name].filter(Boolean).join(" · "), place: x.room ?? "" }));
  const exams: Item[] = s.sessions.filter((x) => x.kind === "QUALIFICATION_EXAM").map((x) => ({ id: x.id, start: x.startsAt, end: x.endsAt, title: x.title, sub: KIND_LABELS[x.kind], lecturer: [x.coach?.name, x.coach2?.name].filter(Boolean).join(" · "), place: x.room ?? "" }));
  const individual: Item[] = s.requests.flatMap((r) =>
    r.lessonSlots.map((l) => ({ id: l.id, start: l.startsAt, end: l.endsAt, title: [r.fullName, r.partnerName].filter(Boolean).join(" / "), sub: r.clubName ?? "", lecturer: (l.coach ?? r.coach)?.name ?? "", place: l.hall?.name ?? "" })),
  ).sort((a, b) => a.start.getTime() - b.start.getTime());

  const all = { program, individual, exams }[tab as "program" | "individual" | "exams"];
  const items = all.filter((x) => !q || `${x.title} ${x.sub} ${x.lecturer} ${x.place}`.toLowerCase().includes(q));
  const allDays = [...new Set(all.map((x) => dayKey(x.start)))].sort();
  const day = allDays.includes(sp.day ?? "") ? sp.day! : "";
  const shown = day ? items.filter((x) => dayKey(x.start) === day) : items;
  const days = [...new Set(shown.map((x) => dayKey(x.start)))];
  const href = (o: { tab?: string; day?: string }) => {
    const u = new URLSearchParams();
    u.set("tab", o.tab ?? tab);
    const d = o.day ?? day; if (d) u.set("day", d);
    if (sp.q) u.set("q", sp.q);
    return `?${u.toString()}`;
  };

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 md:py-10">
      <div className="rounded-2xl bg-gradient-to-br from-[#8a1a26] via-[#5e0f18] to-[#2a0709] p-5 text-white shadow-lg md:p-7">
        <p className="text-xs uppercase tracking-widest text-white/60">GNDSF · განრიგი</p>
        <h1 className="mt-1 text-xl font-bold leading-tight md:text-2xl">{s.title}</h1>
        <p className="mt-1 text-sm text-white/75">{s.city} · {fmtDay(s.startDate)} – {fmtDay(s.endDate)}</p>
      </div>

      <nav className="flex gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1">
        {TABS.map(([k, l]) => (
          <a key={k} href={href({ tab: k })} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium ${tab === k ? "bg-white text-[#7a1620] shadow-sm" : "text-neutral-500"}`}>
            {l}<span className="rounded-full bg-neutral-200/70 px-1.5 text-[11px]">{{ program, individual, exams }[k].length}</span>
          </a>
        ))}
      </nav>

      {allDays.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          <a href={href({ day: "" })} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${!day ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 bg-white text-neutral-700"}`}>ყველა დღე</a>
          {allDays.map((d) => {
            const first = all.find((x) => dayKey(x.start) === d)!;
            return <a key={d} href={href({ day: d })} className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium ${day === d ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 bg-white text-neutral-700"}`}>{fmtDay(first.start)}</a>;
          })}
        </div>
      )}

      <form className="flex gap-2">
        <input type="hidden" name="tab" value={tab} />
        {day && <input type="hidden" name="day" value={day} />}
        <input name="q" defaultValue={sp.q ?? ""} placeholder={tab === "individual" ? "მოძებნეთ თქვენი სახელი ან სტუდია" : "ძებნა"} className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm" />
        <button className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white">ძებნა</button>
      </form>

      {days.length === 0 && <p className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">განრიგი ჯერ არ არის გამოქვეყნებული.</p>}
      {days.map((d) => {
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
