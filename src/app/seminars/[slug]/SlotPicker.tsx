"use client";

import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n/client";

export type SlotView = {
  id: string;
  coachId: string;
  dayKey: string;
  dayLabel: string; // "პარასკევი, 22 იანვარი"
  dayShort: string; // "22 იან"
  weekday: string; // "პარ"
  time: string; // "10:00–10:45"
  startMs: number;
  endMs: number;
  booked: boolean;
  room: string | null;
};
export type CoachView = { id: string; name: string; country: string | null; discipline: string | null; photoUrl: string | null };

const MAX = 4;
const gold = "#c49a5b";

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

// Booking calendar for private lessons:
//  1. pick a lecturer (cards, with free-slot counters)
//  2. pick a day (tabs)
//  3. tap free time chips (up to 4 in total, across lecturers).
// Times that overlap an already chosen lesson are disabled.
// Chosen ids are submitted as repeated `slot` fields.
export default function SlotPicker({ coaches, slots }: { coaches: CoachView[]; slots: SlotView[] }) {
  const t = useT();
  const free = (coachId: string) => slots.filter((s) => s.coachId === coachId && !s.booked).length;
  const first = coaches.find((c) => free(c.id) > 0) ?? coaches[0];
  const [coachId, setCoachId] = useState(first?.id ?? "");
  const [dayKey, setDayKey] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const byId = useMemo(() => new Map(slots.map((s) => [s.id, s])), [slots]);
  const coach = coaches.find((c) => c.id === coachId);

  const days = useMemo(() => {
    const m = new Map<string, { key: string; short: string; weekday: string; label: string; items: SlotView[] }>();
    for (const s of slots.filter((x) => x.coachId === coachId)) {
      if (!m.has(s.dayKey)) m.set(s.dayKey, { key: s.dayKey, short: s.dayShort, weekday: s.weekday, label: s.dayLabel, items: [] });
      m.get(s.dayKey)!.items.push(s);
    }
    return [...m.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [slots, coachId]);

  const activeDay = days.find((d) => d.key === dayKey) ?? days.find((d) => d.items.some((i) => !i.booked)) ?? days[0];

  const pickedSlots = picked.map((id) => byId.get(id)).filter(Boolean) as SlotView[];
  const clash = (s: SlotView) => pickedSlots.some((p) => p.id !== s.id && p.startMs < s.endMs && s.startMs < p.endMs);

  function toggle(s: SlotView) {
    setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : p.length >= MAX ? p : [...p, s.id]));
  }

  if (slots.length === 0) return <p className="text-sm text-white/50">{t("ინდივიდუალური გაკვეთილების დრო მალე დაემატება.")}</p>;

  const morning = activeDay?.items.filter((i) => i.startMs % 864e5 < 10 * 3600e3) ?? []; // UTC 10:00 = 14:00 Tbilisi
  const evening = activeDay?.items.filter((i) => i.startMs % 864e5 >= 10 * 3600e3) ?? [];

  const Chip = ({ s }: { s: SlotView }) => {
    const on = picked.includes(s.id);
    const blocked = !on && (s.booked || clash(s) || picked.length >= MAX);
    return (
      <button
        type="button"
        disabled={s.booked || (!on && blocked)}
        onClick={() => toggle(s)}
        aria-pressed={on}
        title={s.booked ? t("დაკავებულია") : clash(s) ? t("ემთხვევა უკვე არჩეულ დროს") : undefined}
        className={`relative rounded-xl border px-3 py-3 text-center text-sm font-bold tabular-nums transition-all ${
          s.booked
            ? "cursor-not-allowed border-white/5 bg-white/[0.02] text-white/20 line-through"
            : on
              ? "border-[#c49a5b] bg-[#c49a5b] text-black shadow-[0_0_0_3px_rgba(196,154,91,0.25)]"
              : blocked
                ? "cursor-not-allowed border-white/10 text-white/30"
                : "border-white/20 bg-white/[0.04] text-white hover:-translate-y-0.5 hover:border-[#c49a5b]"
        }`}
      >
        {on && <span className="absolute right-1.5 top-1 text-[11px]">✓</span>}
        {s.time}
        {s.booked && <span className="mt-0.5 block text-[10px] font-medium no-underline opacity-80">{t("დაკავებულია")}</span>}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1 · lecturer */}
      <div>
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/60">{t("ლექტორი")}</div>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {coaches.map((c) => {
            const on = c.id === coachId;
            const n = free(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => { setCoachId(c.id); setDayKey(""); }}
                aria-pressed={on}
                className={`flex w-full min-w-0 items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                  on ? "border-[#c49a5b] bg-[#c49a5b]/10" : "border-white/15 bg-white/[0.03] hover:border-[#c49a5b]/60"
                }`}
              >
                {c.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.photoUrl} alt="" className={`h-14 w-14 shrink-0 rounded-full object-cover object-top ring-2 ${on ? "ring-[#c49a5b]" : "ring-white/10"}`} />
                ) : (
                  <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-sm font-bold ${on ? "bg-[#c49a5b] text-black" : "bg-white/10 text-white/80"}`}>
                    {initials(c.name)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-white">{c.name}</span>
                  <span className="block truncate text-xs text-white/50">{[c.country, c.discipline].filter(Boolean).join(" · ") || " "}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${n > 0 ? "bg-emerald-400/15 text-emerald-300" : "bg-white/5 text-white/40"}`}>
                  {n > 0 ? `${n} ${t("თავისუფალი")}` : t("სავსეა")}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2 · day */}
      {days.length > 0 && (
        <div>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/60">{t("დღე")}</div>
          <div className="flex flex-wrap gap-2">
            {days.map((d) => {
              const on = d.key === activeDay?.key;
              const n = d.items.filter((i) => !i.booked).length;
              const mine = d.items.filter((i) => picked.includes(i.id)).length;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setDayKey(d.key)}
                  aria-pressed={on}
                  className={`relative min-w-[96px] rounded-xl border px-4 py-2.5 text-center transition-colors ${
                    on ? "border-[#c49a5b] bg-[#c49a5b] text-black" : "border-white/15 bg-white/[0.03] text-white hover:border-[#c49a5b]/60"
                  }`}
                >
                  <span className={`block text-[11px] font-semibold uppercase ${on ? "text-black/60" : "text-white/50"}`}>{d.weekday}</span>
                  <span className="block text-base font-bold">{d.short}</span>
                  <span className={`block text-[11px] ${on ? "text-black/60" : "text-white/45"}`}>{n}{" "}{t("თავისუფალი")}</span>
                  {mine > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-[11px] font-bold text-black">{mine}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3 · time */}
      {activeDay ? (
        <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-sm font-bold text-[#c49a5b]">{activeDay.label}</div>
            <div className="text-xs text-white/45">{coach?.name}{activeDay.items[0]?.room ? ` · ${activeDay.items[0].room}` : ""}</div>
          </div>
          {morning.length > 0 && (
            <div className="mb-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">{t("დილა")}</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{morning.map((s) => <Chip key={s.id} s={s} />)}</div>
            </div>
          )}
          {evening.length > 0 && (
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">{t("საღამო")}</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{evening.map((s) => <Chip key={s.id} s={s} />)}</div>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-white/50">{t("ამ ლექტორთან დრო ჯერ არ არის.")}</p>
      )}

      {picked.map((id) => <input key={id} type="hidden" name="slot" value={id} />)}

      {/* chosen */}
      <div className={`rounded-2xl border px-4 py-3 ${pickedSlots.length ? "border-[#c49a5b]/50 bg-[#c49a5b]/[0.06]" : "border-white/10 bg-black/30"}`}>
        <div className="mb-1 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-white/60">
          <span>{t("თქვენი არჩევანი")}</span>
          <span className="tabular-nums">{pickedSlots.length} / {MAX}</span>
        </div>
        {pickedSlots.length === 0 ? (
          <p className="text-sm text-white/50">{t("დააჭირეთ თავისუფალ დროს. შეგიძლიათ რამდენიმე გაკვეთილის არჩევა, სხვადასხვა ლექტორთანაც.")}</p>
        ) : (
          <ul className="divide-y divide-white/10">
            {[...pickedSlots].sort((a, b) => a.startMs - b.startMs).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <span className="font-bold text-[#c49a5b]">{s.dayShort}</span> · <span className="font-semibold tabular-nums">{s.time}</span>
                  <span className="text-white/60"> · {coaches.find((c) => c.id === s.coachId)?.name}</span>
                </span>
                <button type="button" onClick={() => toggle(s)} className="rounded-full border border-white/20 px-2.5 py-0.5 text-xs text-white/70 hover:border-white/50 hover:text-white">{t("მოხსნა")}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
