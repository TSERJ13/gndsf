"use client";

import { matchesAll } from "@/lib/textMatch";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, ChevronRight, Copy, FileText, Search, Share, Users, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";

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
  const t = useT();
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      aria-label={t("ბმულის კოპირება")}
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

const short = (url: string) => url.replace(/^https?:\/\//, "").replace(/^(.{26}).+$/, "$1…");

function Channels({ url, title }: { url: string; title: string }) {
  const t = useT();
  const enc = encodeURIComponent(url);
  const btn = "flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-[13.5px] font-bold active:scale-[0.98]";
  return (
    <div className="flex gap-2">
      <a href={`https://wa.me/?text=${enc}`} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#25D366] text-white`}>WhatsApp</a>
      <a href={`viber://forward?text=${enc}`} className={`${btn} bg-[#7360F2] text-white`}>Viber</a>
      <button type="button" onClick={() => shareOut(url, title)} aria-label={t("სხვა")} className={`${btn} max-w-[52px] border border-neutral-200 bg-white text-neutral-700`}>
        <Share size={17} />
      </button>
    </div>
  );
}

export function ShareSheet({ d, onClose }: { d: CardData; onClose: () => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  const list = d.people.filter((p) => matchesAll(q, [p.name]));
  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end justify-center md:items-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="relative flex max-h-[88vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl md:rounded-3xl">
        <div className="mx-auto mt-2 h-[5px] w-10 rounded-full bg-neutral-200 md:hidden" />
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-3">
          <div className="min-w-0">
            <div className="text-[18px] font-bold text-neutral-900">{t("გრაფიკის გაზიარება")}</div>
            <div className="truncate text-[12.5px] text-neutral-500">{d.name} · {d.when}</div>
          </div>
          <button type="button" onClick={onClose} aria-label={t("დახურვა")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-[calc(20px+env(safe-area-inset-bottom))]">
          {/* whole studio */}
          <div className="rounded-2xl border border-neutral-200 p-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F] text-white"><Users size={20} /></span>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-bold text-neutral-900">{t("სტუდიის გრაფიკი")}</div>
                <div className="text-[12px] text-neutral-500">{d.people.length} {t("მონაწილე ·")} {d.rows.length} {t("გამოსვლა")}</div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-neutral-50 py-1 pl-3 pr-1">
              <a href={d.clubUrl} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[13px] text-neutral-600 underline-offset-2 hover:underline">{short(d.clubUrl)}</a>
              <CopyBtn value={d.clubUrl} />
            </div>
            <div className="mt-2.5">
              <Channels url={d.clubUrl} title={`${d.name} · ${d.clubName}`} />
            </div>
          </div>

          {/* one athlete */}
          <div className="mb-2 mt-5 flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wider text-neutral-400">{t("ცალკე მონაწილეს")}</span>
            <span className="text-[12px] text-neutral-400">{d.people.length}</span>
          </div>
          {d.people.length > 5 && (
            <label className="mb-2 flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2.5 text-neutral-400">
              <Search size={17} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ძებნა სახელით…")} className="min-w-0 flex-1 bg-transparent text-[15px] text-neutral-900 outline-none" />
            </label>
          )}
          <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200">
            {list.map((p) => (
              <div key={p.key}>
                <button type="button" onClick={() => setOpen(open === p.key ? null : p.key)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-neutral-50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F]/10 text-[12px] font-bold text-[#8B1E0F]">{initials(p.name)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold leading-snug text-neutral-900">{p.name}</span>
                    <span className="block text-[12px] text-neutral-500">{p.count} {t("გამოსვლა")}{p.start ? ` · №${p.start}` : ""}</span>
                  </span>
                  <span className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold ${open === p.key ? "bg-neutral-900 text-white" : "bg-[#8B1E0F]/[0.08] text-[#8B1E0F]"}`}>
                    <Share size={15} />{t("გაგზავნა")}
                  </span>
                </button>
                {open === p.key && (
                  <div className="space-y-2 bg-neutral-50 px-3 pb-3 pt-1">
                    <div className="flex items-center gap-2 rounded-xl bg-white py-1 pl-3 pr-1 ring-1 ring-neutral-200">
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[13px] text-neutral-600">{short(p.url)}</a>
                      <CopyBtn value={p.url} />
                    </div>
                    <Channels url={p.url} title={`${d.name} · ${p.name}`} />
                  </div>
                )}
              </div>
            ))}
            {list.length === 0 && <div className="px-3 py-5 text-center text-[13px] text-neutral-500">{t("ვერ მოიძებნა")}</div>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ScheduleList({ d }: { d: CardData }) {
  const t = useT();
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
      {d.rows.some((r) => !r.time) && <p className="px-4 pt-2 text-[11.5px] text-neutral-400">{t("დრო გამოჩნდება, როცა ორგანიზატორი გრაფიკს შეავსებს.")}</p>}
    </div>
  );
}

// Schedule tab on the tournament page: the list plus sharing.
export function TournamentSchedule({ d }: { d: CardData }) {
  const t = useT();
  const [sheet, setSheet] = useState(false);
  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-neutral-100 px-3 py-2.5">
        <button type="button" onClick={() => setSheet(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/[0.06]">
          <Share size={16} />{t("გაზიარება")}
        </button>
        <a href={`/portal/competitions/${d.id}/report?type=schedule&inline=1`} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/[0.06]">
          <FileText size={16} />{t("PDF / ბეჭდვა")}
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
  const t = useT();
  const [sheet, setSheet] = useState(false);
  const pct = d.total ? Math.round((d.collected / d.total) * 100) : 0;
  const badge = d.finished ? t("დასრულდა") : d.daysLeft > 0 ? `${d.daysLeft} ${t("დღე")}` : t("მიმდინარეობს");
  const next = d.rows.filter((r) => r.time).slice(0, 3);

  return (
    <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm">
      <Link href={`/portal/tournaments/${d.id}`} className="block bg-gradient-to-br from-[#8B1E0F] to-[#5c1209] px-4 pb-4 pt-3.5 text-white">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">{t("სტუდიის რეგისტრაციები")}</span>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">{badge}</span>
        </div>
        <div className="mt-1 text-[19px] font-bold leading-tight">{d.name}</div>
        <div className="mt-0.5 truncate text-[12.5px] text-white/75">{d.when} · {d.where} · {d.people.length} {t("მონაწილე")}</div>
      </Link>

      <Link href={`/portal/tournaments/${d.id}?tab=money`} className="block px-4 pt-3.5">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-[11px] font-semibold text-neutral-500">{t("შეგროვდა")}</div>
            <div className="text-[20px] font-black tabular-nums text-neutral-900">
              {d.collected}
              <span className="text-[14px] font-bold text-neutral-400"> / {d.total}{d.cur}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-semibold text-neutral-500">{t("ორგანიზატორს")}</div>
            <div className={`text-[16px] font-bold tabular-nums ${d.due > 0 ? "text-[#8B1E0F]" : "text-green-700"}`}>{d.due > 0 ? `${d.due}${d.cur}` : t("გადახდილია")}</div>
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
          <Share size={16} />{t("გაზიარება")}
        </button>
        <a href={`/portal/competitions/${d.id}/report?type=schedule&inline=1`} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-[#8B1E0F] hover:bg-[#8B1E0F]/[0.06]">
          <FileText size={16} />{t("გრაფიკი PDF")}
        </a>
        <Link href={`/portal/tournaments/${d.id}`} className="ml-auto inline-flex h-9 items-center gap-0.5 rounded-lg pl-2.5 pr-1.5 text-[13px] font-semibold text-neutral-600 hover:bg-neutral-50">
          {t("გახსნა")}<ChevronRight size={16} />
        </Link>
      </div>

      {sheet && <ShareSheet d={d} onClose={() => setSheet(false)} />}
    </section>
  );
}
