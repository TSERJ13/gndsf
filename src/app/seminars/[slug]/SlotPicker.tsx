"use client";

import { useMemo, useState } from "react";

export type SlotView = {
  id: string;
  coachId: string;
  dayKey: string;
  dayLabel: string;
  time: string; // "10:00–10:45"
  booked: boolean;
  room: string | null;
};
export type CoachView = { id: string; name: string; country: string | null };

const MAX = 4;

// Calendar of bookable private-lesson slots: pick a lecturer, then tap
// free time slots (up to 4). Selected ids are submitted as `slot` fields.
export default function SlotPicker({ coaches, slots }: { coaches: CoachView[]; slots: SlotView[] }) {
  const firstWithSlots = coaches.find((c) => slots.some((s) => s.coachId === c.id && !s.booked)) ?? coaches[0];
  const [coachId, setCoachId] = useState(firstWithSlots?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);

  const days = useMemo(() => {
    const m = new Map<string, { label: string; items: SlotView[] }>();
    for (const s of slots.filter((x) => x.coachId === coachId)) {
      if (!m.has(s.dayKey)) m.set(s.dayKey, { label: s.dayLabel, items: [] });
      m.get(s.dayKey)!.items.push(s);
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [slots, coachId]);

  const byId = new Map(slots.map((s) => [s.id, s]));
  const coachName = (id: string) => coaches.find((c) => c.id === id)?.name ?? "";

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= MAX ? p : [...p, id]));
  }

  if (slots.length === 0) return <p className="text-sm text-white/50">ინდივიდუალური გაკვეთილების დრო მალე დაემატება.</p>;

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {coaches.map((c) => {
          const on = c.id === coachId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCoachId(c.id)}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                on ? "border-[#c49a5b] bg-[#c49a5b] text-black" : "border-white/20 text-white hover:border-[#c49a5b]/70"
              }`}
            >
              {c.name}
              {c.country && <span className={`ml-2 text-xs font-normal ${on ? "text-black/60" : "text-white/45"}`}>{c.country}</span>}
            </button>
          );
        })}
      </div>

      {days.length === 0 ? (
        <p className="mt-4 text-sm text-white/50">ამ ლექტორთან თავისუფალი დრო ჯერ არ არის.</p>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {days.map(([k, d]) => (
            <div key={k} className="rounded-xl border border-white/10 bg-black/30">
              <div className="border-b border-white/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#c49a5b]">{d.label}</div>
              <div className="grid grid-cols-2 gap-2 p-3">
                {d.items.map((s) => {
                  const on = picked.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={s.booked}
                      onClick={() => toggle(s.id)}
                      aria-pressed={on}
                      className={`rounded-lg border px-2 py-2 text-sm font-semibold tabular-nums transition-colors ${
                        s.booked
                          ? "cursor-not-allowed border-white/5 bg-white/[0.03] text-white/25 line-through"
                          : on
                            ? "border-[#c49a5b] bg-[#c49a5b] text-black"
                            : "border-white/15 text-white hover:border-[#c49a5b]/70"
                      }`}
                    >
                      {s.time}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {picked.map((id) => <input key={id} type="hidden" name="slot" value={id} />)}

      <div className="mt-4 rounded-lg border border-white/10 bg-black/30 px-4 py-3 text-sm">
        {picked.length === 0 ? (
          <span className="text-white/50">აირჩიეთ ერთი ან რამდენიმე დრო (მაქს. {MAX}).</span>
        ) : (
          <ul className="space-y-1">
            {picked.map((id) => {
              const s = byId.get(id)!;
              return (
                <li key={id} className="flex items-center justify-between gap-3">
                  <span>
                    <span className="font-semibold text-[#c49a5b]">{s.dayLabel}</span> · {s.time} · {coachName(s.coachId)}
                  </span>
                  <button type="button" onClick={() => toggle(id)} className="text-xs text-white/50 underline hover:text-white">მოხსნა</button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
