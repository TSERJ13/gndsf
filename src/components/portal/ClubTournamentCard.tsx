"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, ChevronRight, Copy, ExternalLink, FileText, Search, Share, Users, X } from "lucide-react";

export type CardRow = { id: string; day: string | null; dayLabel: string; time: string | null; catName: string; start: number | null; personKey: string; name: string; place: string | null };
export type CardPerson = { key: string; name: string; count: number; fee: number; paid: boolean; text: string; url: string; start: number | null };
export type CardData = {
  id: string;
  name: string;
  when: string;
  where: string;
  daysLeft: number;
  finished: boolean;
  cur: string;
  total: number;
  collected: number;
  due: number;
  regCount: number;
  rows: CardRow[];
  people: CardPerson[];
  results: CardRow[];
  clubName: string;
  clubUrl: string;
  clubText: string;
};

// Shares only the link (it opens the schedule page); no long text.
async function shareOut(url: string, title: string) {
  try {
    if (navigator.share) {
      await navigator.share({ title, url });
      return;
    }
  } catch {
    return; // cancelled
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(url)}`, "_blank", "noopener");
}

function CopyBtn({ value }: { value: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      aria-label="ბმულის კოპირება"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        } catch {}
      }}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 active:bg-neutral-50"
    >
      {ok ? <Check size={17} className="text-green-600" /> : <Copy size={17} />}
    </button>
  );
}

const initials = (n: string) =>
  n
    .split(" - ")
    .map((p) => p.trim().charAt(0))
    .join("");

export function ShareSheet({ d, onClose }: { d: CardData; onClose: () => void }) {
  const [q, setQ] = useState("");
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  const list = d.people.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end justify-center md:items-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="relative flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl md:rounded-3xl">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B1E0F]">{d.name}</div>
            <div className="text-[18px] font-bold text-neutral-900">გრაფიკის გაზიარება</div>
          </div>
          <button type="button" onClick={onClose} aria-label="დახურვა" className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-[calc(20px+env(safe-area-inset-bottom))]">
          {/* whole studio */}
          <div className="mt-2 overflow-hidden rounded-2xl bg-gradient-to-br from-[#8B1E0F] to-[#5c1209] p-4 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15"><Users size={22} /></span>
              <div className="min-w-0">
                <div className="text-[15px] font-bold">მთელი სტუდიის გრაფიკი</div>
                <div className="text-[12px] text-white/75">{d.people.length} მონაწილე · {d.rows.length} გამოსვლა · ყველას დრო და ნომერი</div>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => shareOut(d.clubUrl, `${d.name} · ${d.clubName}`)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-[14px] font-bold text-[#8B1E0F] active:scale-[0.99]">
                <Share size={17} />გაზიარება
              </button>
              <a href={d.clubUrl} target="_blank" rel="noopener noreferrer" aria-label="ნახვა" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                <ExternalLink size={17} />
              </a>
            </div>
          </div>

          {/* one athlete */}
          <div className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-neutral-400">ცალკე მონაწილისთვის</div>
          {d.people.length > 5 && (
            <label className="mb-2 flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2.5 text-neutral-400">
              <Search size={17} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ძებნა სახელით…" className="min-w-0 flex-1 bg-transparent text-[15px] text-neutral-900 outline-none" />
            </label>
          )}
          <div className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
            {list.map((p) => (
              <div key={p.key} className="flex items-center gap-3 px-3 py-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F]/10 text-[13px] font-bold text-[#8B1E0F]">{initials(p.name)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-neutral-900">{p.name}</span>
                  <span className="block text-[12px] text-neutral-500">{p.count} გამოსვლა{p.start ? ` · №${p.start}` : ""}</span>
                </span>
                <CopyBtn value={p.url} />
                <button type="button" onClick={() => shareOut(p.url, `${d.name} · ${p.name}`)} aria-label="გაზიარება" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F] text-white active:scale-95">
                  <Share size={17} />
                </button>
              </div>
            ))}
            {list.length === 0 && <div className="px-3 py-5 text-center text-[13px] text-neutral-500">ვერ მოიძებნა</div>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ScheduleList({ d }: { d: CardData }) {
  const days = [...new Set(d.rows.map((r) => r.dayLabel))];
  return (
    <div>
      {days.map((day) => (
        <div key={day}>
          <div className="px-4 pb-1.5 pt-3 text-[11px] font-bold uppercase tracking-wider text-neutral-400">{day}</div>
          {d.rows.filter((r) => r.dayLabel === day).map((r) => (
            <div key={r.id} className="flex items-center gap-3 px-4 py-2">
              <span className={`w-[52px] shrink-0 rounded-lg py-1 text-center text-[13px] font-bold tabular-nums ${r.time ? "bg-[#8B1E0F]/[0.08] text-[#8B1E0F]" : "bg-neutral-100 text-neutral-400"}`}>{r.time ?? "—"}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold text-neutral-900">{r.name}</span>
                <span className="block truncate text-[11.5px] text-neutral-500">{r.catName}</span>
              </span>
              {r.start ? <span className="shrink-0 rounded-md bg-neutral-900 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">{r.start}</span> : null}
            </div>
          ))}
        </div>
      ))}
      {d.rows.some((r) => !r.time) && <p className="px-4 pt-2 text-[11.5px] text-neutral-400">დრო გამოჩნდება, როცა ორგანიზატორი გრაფიკს შეავსებს.</p>}
    </div>
  );
}

// Schedule tab on the tournament page: the list plus sharing.
export function TournamentSchedule({ d }: { d: CardData }) {
  const [sheet, setSheet] = useState(false);
  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-neutral-100 px-3 py-2.5">
        <button type="button" onClick={() => setSheet(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/[0.06]">
          <Share size={16} />გაზიარება
        </button>
        <a href={`/portal/competitions/${d.id}/report?type=schedule&inline=1`} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/[0.06]">
          <FileText size={16} />PDF / ბეჭდვა
        </a>
      </div>
      <div className="pb-3">
        <ScheduleList d={d} />
      </div>
      {sheet && <ShareSheet d={d} onClose={() => setSheet(false)} />}
    </section>
  );
}

// Dashboard summary: money at a glance, share, and a way into the tournament.
export default function ClubTournamentCard({ d }: { d: CardData }) {
  const [sheet, setSheet] = useState(false);
  const pct = d.total ? Math.round((d.collected / d.total) * 100) : 0;
  const badge = d.finished ? "დასრულდა" : d.daysLeft > 0 ? `${d.daysLeft} დღე` : "მიმდინარეობს";
  const next = d.rows.filter((r) => r.time).slice(0, 3);

  return (
    <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm">
      <Link href={`/portal/tournaments/${d.id}`} className="block bg-gradient-to-br from-[#8B1E0F] to-[#5c1209] px-4 pb-4 pt-3.5 text-white">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">სტუდიის რეგისტრაციები</span>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">{badge}</span>
        </div>
        <div className="mt-1 text-[19px] font-bold leading-tight">{d.name}</div>
        <div className="mt-0.5 truncate text-[12.5px] text-white/75">{d.when} · {d.where} · {d.people.length} მონაწილე</div>
      </Link>

      <Link href={`/portal/tournaments/${d.id}?tab=money`} className="block px-4 pt-3.5">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-[11px] font-semibold text-neutral-500">შეგროვდა</div>
            <div className="text-[20px] font-black tabular-nums text-neutral-900">
              {d.collected}
              <span className="text-[14px] font-bold text-neutral-400"> / {d.total}{d.cur}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-semibold text-neutral-500">ორგანიზატორს</div>
            <div className={`text-[16px] font-bold tabular-nums ${d.due > 0 ? "text-[#8B1E0F]" : "text-green-700"}`}>{d.due > 0 ? `${d.due}${d.cur}` : "გადახდილია"}</div>
          </div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100">
          <div className="h-full rounded-full bg-green-600" style={{ width: `${pct}%` }} />
        </div>
      </Link>

      {next.length > 0 && (
        <div className="mt-2">
          <ScheduleList d={{ ...d, rows: next }} />
        </div>
      )}

      <div className="mt-2 flex items-center gap-2 border-t border-neutral-100 px-3 py-2.5">
        <button type="button" onClick={() => setSheet(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/[0.06]">
          <Share size={16} />გაზიარება
        </button>
        <a href={`/portal/competitions/${d.id}/report?type=schedule&inline=1`} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/[0.06]">
          <FileText size={16} />გრაფიკი PDF
        </a>
        <Link href={`/portal/tournaments/${d.id}`} className="ml-auto inline-flex h-9 items-center gap-0.5 rounded-lg pl-2.5 pr-1.5 text-[13px] font-semibold text-neutral-600 hover:bg-neutral-50">
          გახსნა<ChevronRight size={16} />
        </Link>
      </div>

      {sheet && <ShareSheet d={d} onClose={() => setSheet(false)} />}
    </section>
  );
}
