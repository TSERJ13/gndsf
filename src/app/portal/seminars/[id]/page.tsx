import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ReportsMenu from "./ReportsMenu";
import CopyLink from "./CopyLink";
import StatusSelect from "./StatusSelect";
import DeleteButton from "./DeleteButton";
import SmsButton from "./SmsButton";
import LessonFields from "./LessonFields";
import FormSelect from "./FormSelect";
import { scheduleSig } from "@/lib/schedule-sig";
import { CURRENCIES, CURRENCY_LABEL, currencySymbol, fmtMoney, fmtAmounts, groupCurrencies } from "@/lib/currency";
import { shareUrl, scheduleUrl } from "@/lib/seminar-share";
import { loadReport, personKey, ROLES } from "@/lib/seminar-report";
import {
  DISCIPLINE_GE,
  KIND_LABELS,
  REQUEST_STATUS_LABELS,
  examLabel,
  requireSeminarAccess,
  REG_STATUS_LABELS,
  REG_STATUS_STYLE,
  ROLE_LABELS,
  dayKey,
  fmtDay,
  fmtDateTime,
  fmtTime,
  toTbilisiInput,
} from "@/lib/seminars";
import {
  addCoach,
  deleteCoach,
  deleteSeminar,
  deleteRegistration,
  deleteRequest,
  scheduleRequest,
  resendRequestMail,
  emailFullSchedule,
  setRegistrationStatus,
  setRegistrationRoles,
  updateSeminar,
  updatePrices,
  addHall,
  deleteHall,
} from "../actions";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "სემინარი · ადმინი" };

const input = "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
const label = "text-xs uppercase tracking-wider text-neutral-500";
const btn = "rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700";
const card = "rounded-lg border border-neutral-200 bg-white p-4";

const TABS = [
  ["overview", "ანალიტიკა"],
  ["people", "მონაწილეები"],
  ["judges", "სამსაჯო გამოცდა"],
  ["requests", "ინდივიდუალური მოთხოვნები"],
  ["calendar", "კალენდარი"],
  ["prices", "ფასები"],
  ["manage", "მართვა"],
] as const;

const ROLE_HEX: Record<string, string> = { ATHLETE: "#7a1620", COACH: "#f59e0b", JUDGE: "#0284c7", SEMINAR_JUDGE: "#0284c7" };
const STATUS_HEX: Record<string, string> = { CONFIRMED: "#16a34a", PENDING: "#f59e0b", WAITLIST: "#0ea5e9", CANCELLED: "#a3a3a3" };
const EXAM_HEX: Record<number, string> = { 3: "#7a1620", 2: "#f59e0b", 1: "#0284c7" };
const REQ_HEX: Record<string, string> = { PENDING: "#f59e0b", SCHEDULED: "#16a34a", DECLINED: "#dc2626", CANCELLED: "#a3a3a3" };
const FIN_HEX = ["#7a1620", "#f59e0b", "#0284c7", "#16a34a", "#7c3aed", "#0d9488"];
const STUDIO_HEX = ["#7a1620", "#f59e0b", "#0284c7", "#16a34a", "#7c3aed", "#0d9488", "#e11d48"];
const ROLE_COLOR: Record<string, string> = { ATHLETE: "bg-[#7a1620]", COACH: "bg-amber-500", JUDGE: "bg-sky-600", SEMINAR_JUDGE: "bg-sky-600" };
const ROLE_BADGE: Record<string, string> = {
  ATHLETE: "bg-rose-50 text-rose-800 border-rose-200",
  COACH: "bg-amber-50 text-amber-800 border-amber-200",
  JUDGE: "bg-sky-50 text-sky-800 border-sky-200",
  SEMINAR_JUDGE: "bg-sky-50 text-sky-800 border-sky-200",
};

function Kpi({ label: l, value, sub, accent }: { label: string; value: string | number; sub?: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${accent ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-200 bg-white"}`}>
      <div className={`text-3xl font-bold tabular-nums ${accent ? "" : "text-neutral-900"}`}>{value}</div>
      <div className={`mt-1 text-xs ${accent ? "text-white/80" : "text-neutral-500"}`}>{l}</div>
      {sub && <div className={`mt-0.5 text-[11px] ${accent ? "text-white/60" : "text-neutral-400"}`}>{sub}</div>}
    </div>
  );
}


type Seg = { label: string; value: number; color: string; note?: string };
function Donut({ title, segs, center, centerLabel, hint }: { title: string; segs: Seg[]; center: string | number; centerLabel: string; hint?: string }) {
  const R = 44;
  const C = 2 * Math.PI * R;
  const total = segs.reduce((n, x) => n + x.value, 0);
  let acc = 0;
  return (
    <div className={card}>
      <h3 className="mb-4 font-semibold">{title}</h3>
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-5">
        <svg viewBox="0 0 120 120" className="h-36 w-36 shrink-0 -rotate-90" role="img" aria-label={title}>
          <circle cx="60" cy="60" r={R} fill="none" stroke="#f1efec" strokeWidth="16" />
          {total > 0 && segs.filter((x) => x.value > 0).map((x) => {
            const len = (x.value / total) * C;
            const el = <circle key={x.label} cx="60" cy="60" r={R} fill="none" stroke={x.color} strokeWidth="16" strokeDasharray={`${Math.max(len - 1.5, 0.5)} ${C - Math.max(len - 1.5, 0.5)}`} strokeDashoffset={-acc} />;
            acc += len;
            return el;
          })}
          <g transform="rotate(90 60 60)">
            <text x="60" y="58" textAnchor="middle" className="fill-neutral-900" style={{ fontSize: 20, fontWeight: 700 }}>{center}</text>
            <text x="60" y="73" textAnchor="middle" className="fill-neutral-500" style={{ fontSize: 8 }}>{centerLabel}</text>
          </g>
        </svg>
        <ul className="w-full min-w-0 space-y-1.5 text-sm sm:flex-1">
          {segs.map((x) => (
            <li key={x.label} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2"><i className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: x.color }} /><span className="truncate">{x.label}</span></span>
              <span className="shrink-0 font-semibold tabular-nums">{x.note ?? x.value}</span>
            </li>
          ))}
        </ul>
      </div>
      {hint && <p className="mt-3 text-xs text-neutral-400">{hint}</p>}
    </div>
  );
}

function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 border-b border-neutral-200 pb-2">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-neutral-900">{title}</h2>
        {sub && <p className="text-xs text-neutral-500">{sub}</p>}
      </div>
    </div>
  );
}

const STATUS_OPTS = Object.entries(REG_STATUS_LABELS).map(([value, label]) => ({ value, label }));
// "07.12.2026" over "13:27" (Tbilisi) — compact two-line cell
function shortDate(d: Date) {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ka-GE", { timeZone: "Asia/Tbilisi", ...o }).format(d);
  return (
    <>
      <div>{f({ day: "2-digit", month: "2-digit", year: "numeric" })}</div>
      <div className="text-neutral-400">{f({ hour: "2-digit", minute: "2-digit", hour12: false })}</div>
    </>
  );
}

function StatusChips({ id, status, compact = false }: { id: string; status: string; compact?: boolean }) {
  return <StatusSelect id={id} status={status} options={STATUS_OPTS} action={setRegistrationStatus} block={!compact} icon={compact} />;
}

type RegLite = { id: string; fullName: string; role: "ATHLETE" | "COACH" | "JUDGE" | "SEMINAR_JUDGE"; extraRoles?: ("ATHLETE" | "COACH" | "JUDGE" | "SEMINAR_JUDGE")[]; clubName: string | null; phone: string | null; email: string | null; status: keyof typeof REG_STATUS_LABELS; examCategory: number | null; createdAt: Date };
// Role chips; for seminar participants they open a small editor so staff can
// fix roles or mark one person with several (e.g. coach + judge).
const EDIT_ROLES = [["COACH", "მწვრთნელი"], ["ATHLETE", "ათლეტი"], ["SEMINAR_JUDGE", "მსაჯი"]] as const;
function RoleChips({ x }: { x: RegLite }) {
  const roles = [x.role, ...(x.extraRoles ?? [])];
  const chips = (
    <span className="inline-flex flex-wrap gap-1">
      {roles.map((r) => (
        <span key={r} className={`inline-block rounded-full border px-2 py-0.5 text-[11px] ${ROLE_BADGE[r]}`}>
          {r === "JUDGE" && x.examCategory ? `${ROLE_LABELS[r]} · ${x.examCategory} კატ.` : ROLE_LABELS[r]}
        </span>
      ))}
    </span>
  );
  if (x.role === "JUDGE") return chips;
  return (
    <details className="group relative inline-block">
      <summary className="flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden" title="როლის შეცვლა">
        {chips}
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-neutral-400 group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <form action={setRegistrationRoles} className="absolute left-0 z-20 mt-1 w-48 space-y-1.5 rounded-xl border border-neutral-200 bg-white p-3 text-sm shadow-lg">
        <input type="hidden" name="id" value={x.id} />
        <div className="text-[11px] font-semibold text-neutral-500">როლი (შეიძლება რამდენიმე)</div>
        {EDIT_ROLES.map(([k, l]) => (
          <label key={k} className="flex items-center gap-2">
            <input type="checkbox" name="roles" value={k} defaultChecked={roles.includes(k)} className="h-4 w-4 accent-[#7a1620]" />
            {l}
          </label>
        ))}
        <button className="mt-1 w-full rounded-lg bg-[#7a1620] px-3 py-1.5 text-xs font-semibold text-white">შენახვა</button>
      </form>
    </details>
  );
}

function RegCard({ x, amount }: { x: RegLite; amount?: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-semibold">{x.fullName}</div>
          {x.clubName && <div className="truncate text-xs text-neutral-500">{x.clubName}</div>}
        </div>
        <span className="shrink-0"><RoleChips x={x} /></span>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-1 text-xs text-neutral-600">
        {x.phone && <div className="flex gap-2"><dt className="w-24 shrink-0 text-neutral-400">ტელეფონი</dt><dd className="tabular-nums"><a href={`tel:${x.phone}`} className="underline-offset-2 hover:underline">{x.phone}</a></dd></div>}
        {x.email && <div className="flex gap-2"><dt className="w-24 shrink-0 text-neutral-400">ელფოსტა</dt><dd className="min-w-0 truncate">{x.email}</dd></div>}
        <div className="flex gap-2"><dt className="w-24 shrink-0 text-neutral-400">დრო</dt><dd>{fmtDateTime(x.createdAt)}</dd></div>
        {amount !== undefined && <div className="flex gap-2"><dt className="w-24 shrink-0 text-neutral-400">გადასახდელი</dt><dd className="font-semibold">{amount}</dd></div>}
      </dl>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-100 pt-3">
        <StatusChips id={x.id} status={x.status} />
        <form action={deleteRegistration}><input type="hidden" name="id" value={x.id} /><DeleteButton message={`წაიშალოს ${x.fullName}? ეს მოქმედება ვერ გაუქმდება.`} /></form>
      </div>
    </div>
  );
}

function Bar({ pct, color = "bg-[#7a1620]" }: { pct: number; color?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
      <div className={`h-full rounded-full ${pct >= 100 ? "bg-red-600" : color}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

export default async function AdminSeminar({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; tab?: string; cal?: string; focus?: string; q?: string; role?: string; session?: string; status?: string; cat?: string }>;
}) {
  const { id } = await params;
  const { access } = await requireSeminarAccess(id);
  const canManage = access === "manage";
  const sp = await searchParams;
  const { ok, error } = sp;
  const visibleTabs = TABS.filter(([k]) => canManage || k !== "manage");
  const tab = visibleTabs.some(([k]) => k === sp.tab) ? (sp.tab as (typeof TABS)[number][0]) : "overview";

  if (sp.tab === "calendar") redirect(`/seminar-calendar/${id}`);
  const r = await loadReport(id);
  if (!r) notFound();
  const s = r.seminar;
  const t = r.totals;
  const GEL = (n: number) => fmtMoney(n, s.currency);
  const gcur = groupCurrencies(s);
  const cur = currencySymbol(gcur.individual);

  const pendingRegs = t.status.PENDING;
  const fin = r.finance;
  const owed = new Map(r.people.map((x) => [x.key, fmtAmounts(x.amounts)]));
  const organizers = canManage ? await db.user.findMany({ where: { role: "SEMINAR_ORGANIZER", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }) : [];
  const pdf = (type: string, extra = "") => `/portal/seminars/${s.id}/pdf?type=${type}${extra}&inline=1`;
  const xlsx = `/portal/seminars/${s.id}/export?format=xlsx`;
  const tabHref = (k: string) => `/portal/seminars/${s.id}?tab=${k}`;

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="space-y-4">
        {canManage && <Link href="/portal/seminars" className="inline-block text-sm text-neutral-500 hover:text-neutral-900">← სემინარები</Link>}
        <div className="relative rounded-2xl bg-gradient-to-br from-[#8a1a26] via-[#5e0f18] to-[#2a0709] p-5 text-white shadow-lg md:p-8">
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/[0.06]" />
            <div className="absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-white/[0.04]" />
          </div>
          <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold uppercase tracking-wider">
                <span className={`rounded-full px-2.5 py-1 ${s.isPublished ? "bg-green-400/20 text-green-100" : "bg-amber-400/20 text-amber-100"}`}>{s.isPublished ? "გამოქვეყნებული" : "დრაფტი"}</span>
                <span className={`rounded-full px-2.5 py-1 ${s.registrationOpen ? "bg-green-400/20 text-green-100" : "bg-white/15 text-white/80"}`}>რეგისტრაცია {s.registrationOpen ? "ღიაა" : "დახურულია"}</span>
              </div>
              <h1 className="mt-3 text-2xl font-bold leading-tight md:text-3xl">{s.title}</h1>
              <p className="mt-2 text-sm text-white/75">{s.city}{s.venue ? ` · ${s.venue}` : ""} · {fmtDay(s.startDate)} – {fmtDay(s.endDate)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ReportsMenu>
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#7a1620] shadow-sm hover:bg-neutral-100">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14" /></svg>
                  ანგარიშები
                  <svg viewBox="0 0 24 24" className="h-4 w-4 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
                </summary>
                <div className="absolute left-0 z-30 mt-2 w-[min(340px,calc(100vw-3rem))] overflow-hidden rounded-xl border border-neutral-200 bg-white text-neutral-900 shadow-xl md:left-auto md:right-0">
                  <div className="border-b border-neutral-100 bg-neutral-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">PDF · გახსნა პრევიუში</div>
                  <ul className="py-1 text-sm">
                    {([
                      ["summary", "ანალიტიკური ანგარიში", "ფინანსები, სტატუსები"],
                      ["participants", "მონაწილეები", "ათლეტები და მწვრთნელები"],
                      ["judges", "სამსაჯო გამოცდა", "კატეგორიების მიხედვით"],
                      ["slots", "ინდივიდუალური მოთხოვნები", "ლექტორი და დრო"],
                      ["full", "სრული ანგარიში", "ყველაფერი ერთად"],
                    ] as const).map(([k, title, sub]) => (
                      <li key={k}>
                        <a href={pdf(k)} target="_blank" rel="noopener" className="flex items-center justify-between gap-3 px-4 py-2 hover:bg-neutral-50">
                          <span><span className={`block ${k === "full" ? "font-semibold" : "font-medium"}`}>{title}</span><span className="block text-xs text-neutral-400">{sub}</span></span>
                          <span className="text-xs text-neutral-400">PDF ↗</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                  <div className="border-y border-neutral-100 bg-neutral-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Excel</div>
                  <div className="space-y-1 p-3">
                    <a href={xlsx} className="flex items-center justify-between rounded-lg bg-green-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-green-800">ჩამოტვირთვა (.xlsx)<span className="text-xs text-white/70">ყველა ფურცელი</span></a>
                    <a href={`/portal/seminars/${s.id}/export`} className="block px-1 pt-1 text-xs text-neutral-500 underline">მხოლოდ CSV</a>
                  </div>
                  <div className="border-y border-neutral-100 bg-neutral-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">საიდუმლო ბმული (კოდით)</div>
                  <div className="space-y-2 p-3">
                    <CopyLink url={shareUrl(s.id)} />
                    <p className="text-[11px] leading-snug text-neutral-500">მხოლოდ ნახვა: მონაწილეები, სამსაჯო გამოცდა, ინდივიდუალური. ბმული არსად ქვეყნდება, მხოლოდ თქვენ აგზავნით. კოდს ითხოვს.</p>
                  </div>
                </div>
              </ReportsMenu>
              <Link href={`/seminars/${s.slug}`} className="rounded-lg border border-white/30 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10" target="_blank">საჯარო გვერდი{s.isPublished ? "" : " (preview)"} ↗</Link>
            </div>
          </div>
        </div>

        {ok && <p className="rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">{ok === "mail" ? "შენახულია. განრიგი ელფოსტით გაეგზავნა მონაწილეს." : ok === "mailed" ? "ცხრილი თქვენს ელფოსტაზე გაიგზავნა." : "შენახულია."}</p>}
        {error && <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{error === "mail" ? "წერილი ვერ გაიგზავნა (გადაამოწმეთ ელფოსტა და გაკვეთილების დრო)." : error === "slot" ? "დაგეგმილად რომ მონიშნოთ, ყველა გაკვეთილს დრო უნდა ჰქონდეს (დასრულება დაწყების შემდეგ)." : "გადაამოწმეთ შევსებული ველები (დრო/დასრულება დაწყების შემდეგ უნდა იყოს)."}</p>}

        <div className="flex items-center gap-2">
        <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1">
          {visibleTabs.filter(([k]) => k !== "prices" && k !== "calendar").map(([k, l]) => {
            const n = k === "people" ? t.byRole.ATHLETE + t.byRole.COACH + t.byRole.SEMINAR_JUDGE : k === "judges" ? t.byRole.JUDGE  : k === "requests" ? t.requests : null;
            return (
              <Link
                key={k}
                href={k === "calendar" ? `/seminar-calendar/${s.id}` : tabHref(k)}
                target={k === "calendar" ? "_blank" : undefined}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition md:px-4 ${tab === k ? "bg-white text-[#7a1620] shadow-sm" : "text-neutral-500 hover:text-neutral-900"}`}
              >
                {l}{k === "calendar" && <span aria-hidden className="text-[11px] opacity-60">↗</span>}
                {n !== null && <span className={`rounded-full px-1.5 text-[11px] ${tab === k ? "bg-[#7a1620]/10 text-[#7a1620]" : "bg-white text-neutral-600"}`}>{n}</span>}
              </Link>
            );
          })}
        </nav>
        {visibleTabs.some(([k]) => k === "calendar") && (
          <Link
            href={`/seminar-calendar/${s.id}`}
            target="_blank"
            className="flex shrink-0 items-center gap-2 rounded-xl border border-[#7a1620]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#7a1620] shadow-sm transition hover:bg-[#7a1620] hover:text-white"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4.5" width="18" height="16" rx="2.5" /><path d="M3 9.5h18M8 3v3M16 3v3" /></svg>
            კალენდარი
            <span aria-hidden className="text-[11px] opacity-60">↗</span>
          </Link>
        )}
        <Link
          href={tabHref("prices")}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition ${tab === "prices" ? "bg-[#7a1620] text-white ring-2 ring-[#7a1620]/25" : "border border-[#7a1620]/25 bg-white text-[#7a1620] hover:bg-[#7a1620] hover:text-white"}`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M14.8 9.2a3 3 0 0 0-2.8-1.7c-1.7 0-3 1-3 2.3 0 3 6 1.6 6 4.6 0 1.3-1.3 2.3-3 2.3a3.1 3.1 0 0 1-2.9-1.8M12 6v1.5M12 16.5V18" /></svg>
          ფასები
        </Link>
        </div>
      </div>

      {tab === "overview" && (
        <div className="space-y-10">
          {/* KPI strip */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Kpi accent label="უნიკალური მონაწილე" value={t.people} />
            <Kpi label="ათლეტი" value={t.byRole.ATHLETE} />
            <Kpi label="მწვრთნელი" value={t.byRole.COACH} />
            <Kpi label="მსაჯი (გამოცდა)" value={t.byRole.JUDGE} sub={`3 კატ.: ${t.examByCategory[3]} · 2 კატ.: ${t.examByCategory[2]} · 1 კატ.: ${t.examByCategory[1]}`} />
            <Kpi label="ინდივიდუალური მოთხოვნა" value={t.requests} sub={`დაგეგმილი: ${t.requestsByStatus.SCHEDULED} · განხილვაში: ${t.requestsByStatus.PENDING}`} />
          </div>

          {pendingRegs > 0 && (
            <Link href={`${tabHref("people")}&status=PENDING`} className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100">
              <span><b>{pendingRegs}</b> რეგისტრაცია ელოდება დადასტურებას</span>
              <span className="shrink-0 font-medium">გახსნა →</span>
            </Link>
          )}

          {/* Registrations */}
          <section>
            <SectionTitle title="რეგისტრაციები" sub="მონაწილეები როლით და სტატუსით" />
            <div className="grid gap-5 md:grid-cols-2">
              <Donut
                title="მონაწილეები როლის მიხედვით"
                center={t.people} centerLabel="ადამიანი"
                segs={ROLES.map((role) => ({ label: ROLE_LABELS[role], value: t.byRole[role], color: ROLE_HEX[role] }))}
              />
              <Donut
                title="რეგისტრაციის სტატუსი"
                center={t.regs} centerLabel="რეგისტრაცია"
                segs={(Object.keys(t.status) as (keyof typeof t.status)[]).map((k) => ({ label: REG_STATUS_LABELS[k], value: t.status[k], color: STATUS_HEX[k] }))}
              />
            </div>
          </section>

          {/* Exam + individual */}
          <section>
            <SectionTitle title="გამოცდა და ინდივიდუალური" sub="სამსაჯო გამოცდის კატეგორიები და ინდივიდუალურის მოთხოვნები" />
            <div className="grid gap-5 md:grid-cols-2">
              <Donut
                title="სამსაჯო გამოცდა"
                center={t.examByCategory[1] + t.examByCategory[2] + t.examByCategory[3]} centerLabel="მსაჯი"
                segs={[3, 2, 1].map((c) => ({ label: `${c} კატეგორია`, value: t.examByCategory[c], color: EXAM_HEX[c] }))}
              />
              <Donut
                title="ინდივიდუალური მოთხოვნები"
                center={t.requests} centerLabel="მოთხოვნა"
                segs={(Object.keys(t.requestsByStatus) as (keyof typeof t.requestsByStatus)[]).map((k) => ({ label: REQUEST_STATUS_LABELS[k], value: t.requestsByStatus[k], color: REQ_HEX[k] }))}
              />
            </div>
          </section>

          {/* Finance */}
          <section>
            <SectionTitle title="ფინანსები" sub={fin.priced ? "გაუქმებული რეგისტრაციები არ ითვლება" : "ფასები ჯერ არ არის მითითებული"} />
            {fin.priced ? (
              <div className="space-y-5">
                {fin.byCurrency.map((b, bi) => (
                  <div key={b.currency}>
                    {fin.byCurrency.length > 1 && <div className="mb-1.5 text-xs font-semibold text-neutral-500">{CURRENCY_LABEL[b.currency as keyof typeof CURRENCY_LABEL]}</div>}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <Kpi accent={bi === 0} label="მოსალოდნელი შემოსავალი" value={fmtMoney(b.total, b.currency)} />
                      <Kpi label="დადასტურებული" value={fmtMoney(b.paid, b.currency)} />
                      <Kpi label="დარჩენილი" value={fmtMoney(b.total - b.paid, b.currency)} />
                    </div>
                  </div>
                ))}
                {fin.byCurrency.length > 1 ? (
                  <div className={`${card} overflow-x-auto p-0`}>
                    <table className="w-full text-sm">
                      <thead className="bg-neutral-50 text-left text-xs text-neutral-500"><tr><th className="px-3 py-2">მიმართულება</th><th className="px-3 py-2 text-right">რაოდ.</th><th className="px-3 py-2 text-right">ფასი</th><th className="px-3 py-2 text-right">ჯამი</th></tr></thead>
                      <tbody>
                        {fin.items.filter((x) => x.count > 0 || x.unit > 0).map((x) => (
                          <tr key={x.key} className="border-t border-neutral-100"><td className="px-3 py-2">{x.label}</td><td className="px-3 py-2 text-right tabular-nums">{x.count}</td><td className="px-3 py-2 text-right tabular-nums">{fmtMoney(x.unit, x.currency)}</td><td className="px-3 py-2 text-right font-semibold tabular-nums">{fmtMoney(x.amount, x.currency)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                <div className="grid gap-5 md:grid-cols-2">
                  <Donut
                    title="შემოსავალი მიმართულებით"
                    center={fmtMoney(fin.total, fin.byCurrency[0]?.currency ?? s.currency)} centerLabel="სულ"
                    segs={fin.items.map((x, i) => ({ label: x.label, value: x.amount, color: FIN_HEX[i], note: fmtMoney(x.amount, x.currency) }))}
                  />
                  {fin.byLecturer.length > 0 && (
                    <Donut
                      title="ინდივიდუალური ლექტორების მიხედვით"
                      center={fmtMoney(fin.byLecturer.reduce((n, x) => n + x.amount, 0), fin.individualCurrency)} centerLabel="ინდივიდუალური"
                      segs={fin.byLecturer.map((x, i) => ({ label: `${x.name} · ${x.lessons} გაკვ.`, value: x.amount, color: STUDIO_HEX[i % STUDIO_HEX.length], note: fmtMoney(x.amount, fin.individualCurrency) }))}
                    />
                  )}
                </div>
                )}
              </div>
            ) : (
              <p className={`${card} text-sm text-neutral-500`}><>მიუთითეთ ფასები „<Link href={tabHref("prices")} className="underline">ფასები</Link>“ ტაბში — აქ გამოჩნდება შემოსავალი მიმართულებებისა და ლექტორების მიხედვით.</></p>
            )}
          </section>

          {/* Timeline */}
          <section>
            <SectionTitle title="რეგისტრაციის დინამიკა" sub="რამდენი რეგისტრაცია და მოთხოვნა მოვიდა თითო დღეში" />
            <div className={card}>
              {r.timeline.length === 0 ? <p className="text-sm text-neutral-500">ჯერ მონაცემები არ არის.</p> : (() => {
                const byDay = new Map(r.timeline.map((x) => [x.day, x]));
                const first = new Date(r.timeline[0].day + "T00:00:00Z");
                const last = new Date(r.timeline[r.timeline.length - 1].day + "T00:00:00Z");
                const days: { day: string; regs: number; slots: number }[] = [];
                for (let d = first; d <= last && days.length < 90; d = new Date(d.getTime() + 86_400_000)) {
                  const k = d.toISOString().slice(0, 10);
                  days.push({ day: k, regs: byDay.get(k)?.regs ?? 0, slots: byDay.get(k)?.slots ?? 0 });
                }
                const max = Math.max(...days.map((x) => x.regs + x.slots), 1);
                const total = days.reduce((n, x) => n + x.regs + x.slots, 0);
                return (
                  <>
                    <div className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm text-neutral-600">
                      <span>სულ: <b className="text-lg text-neutral-900">{total}</b></span>
                      <span>საუკეთესო დღე: <b className="text-neutral-900">{Math.max(...days.map((x) => x.regs + x.slots))}</b></span>
                    </div>
                    <div className="flex h-44 items-end gap-2 overflow-x-auto border-b border-neutral-200 pb-1">
                      {days.map((x) => (
                        <div key={x.day} className="flex w-12 shrink-0 flex-col items-center justify-end gap-1" title={`${x.day}: ${x.regs} რეგისტრაცია, ${x.slots} ინდივიდუალური`}>
                          <span className="text-[11px] font-semibold tabular-nums">{x.regs + x.slots || ""}</span>
                          <div className="flex w-8 flex-col justify-end overflow-hidden rounded-t" style={{ height: `${((x.regs + x.slots) / max) * 110}px` }}>
                            <div className="bg-sky-600" style={{ flex: x.slots }} />
                            <div className="bg-[#7a1620]" style={{ flex: x.regs }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-1 flex gap-2 overflow-x-auto">
                      {days.map((x) => <span key={x.day} className="w-12 shrink-0 text-center text-[10px] text-neutral-500">{x.day.slice(5).replace("-", ".")}</span>)}
                    </div>
                  </>
                );
              })()}
              <div className="mt-3 flex gap-4 text-xs text-neutral-500"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#7a1620]" />რეგისტრაცია</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-sky-600" />ინდივიდუალური მოთხოვნა</span></div>
            </div>
          </section>
        </div>
      )}

      {tab === "people" && (() => {
        const q = (sp.q ?? "").trim().toLowerCase();
        const list = s.registrations.filter((x) =>
          x.role !== "JUDGE" &&
          (!sp.role || x.role === sp.role || x.extraRoles.includes(sp.role as typeof x.role)) &&
          (!sp.status || x.status === sp.status) &&
          (!q || `${x.fullName} ${x.clubName ?? ""} ${x.phone ?? ""} ${x.email ?? ""}`.toLowerCase().includes(q)),
        ).sort((a, b) => a.fullName.localeCompare(b.fullName, "ka"));
        return (
          <section className="space-y-4">
            <form className={`${card} grid gap-3 sm:grid-cols-2 md:grid-cols-[1.6fr_1fr_1fr_auto] md:items-end`} action={`/portal/seminars/${s.id}`}>
              <input type="hidden" name="tab" value="people" />
              <label className={label}>ძებნა<input name="q" defaultValue={sp.q ?? ""} placeholder="სახელი, სტუდია, ტელეფონი, ელფოსტა" className={input} /></label>
              <label className={label}>როლი
                <FormSelect name="role" defaultValue={sp.role ?? ""} options={[{ value: "", label: "ყველა" }, ...ROLES.filter((x) => x !== "JUDGE").map((x) => ({ value: x, label: ROLE_LABELS[x] }))]} />
              </label>
              <label className={label}>სტატუსი
                <FormSelect name="status" defaultValue={sp.status ?? ""} options={[{ value: "", label: "ყველა" }, ...Object.entries(REG_STATUS_LABELS).map(([k, v]) => ({ value: k, label: v }))]} />
              </label>
              <div className="flex gap-2"><button className={btn}>ფილტრი</button><Link href={tabHref("people")} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm">გასუფთავება</Link></div>
            </form>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-600">
              <span>ნაპოვნია <b>{list.length}</b> ჩანაწერი</span>
              <span className="flex flex-wrap gap-2">
                {ROLES.filter((x) => x !== "JUDGE").map((x) => (
                  <a key={x} target="_blank" rel="noopener" href={pdf("participants", `&role=${x}`)} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-sm transition hover:border-[#7a1620] hover:text-[#7a1620]">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14" /></svg>
                    PDF · {x === "ATHLETE" ? "ათლეტები" : x === "COACH" ? "მწვრთნელები" : "მსაჯები"}
                  </a>
                ))}
              </span>
            </div>
            <div className="hidden overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm lg:block">
              <table className="w-full table-fixed text-sm">
                <colgroup>
                  <col className="w-[27%]" />
                  <col className="w-[17%]" />
                  <col className="w-[27%]" />
                  <col className="w-[13%]" />
                  {fin.priced && <col className="w-[11%]" />}
                  <col className="w-[92px]" />
                </colgroup>
                <thead className="bg-neutral-50 text-left text-[12px] font-semibold text-neutral-500">
                  <tr><th className="px-3 py-2.5">მონაწილე</th><th className="px-3 py-2.5">სტუდია</th><th className="px-3 py-2.5">კონტაქტი</th><th className="px-3 py-2.5">რეგისტრაცია</th>{fin.priced && <th className="px-3 py-2.5 text-right">გადასახდელი</th>}<th className="px-3 py-2.5">სტატუსი</th></tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {list.length === 0 && <tr><td colSpan={fin.priced ? 6 : 5} className="px-3 py-6 text-center text-neutral-500">ჩანაწერები ვერ მოიძებნა.</td></tr>}
                  {list.map((x) => (
                    <tr key={x.id} className="align-middle">
                      <td className="px-3 py-2.5">
                        <div className="break-words font-medium leading-snug">{x.fullName}</div>
                        <div className="mt-1"><RoleChips x={x} /></div>
                      </td>
                      <td className="break-words px-3 py-2.5 text-sm leading-snug">{x.clubName ?? "—"}</td>
                      <td className="px-3 py-2.5 text-xs">
                        <div className="flex items-center gap-1.5 tabular-nums">{x.phone ?? "—"}{x.phone && <SmsButton id={x.id} name={x.fullName} phone={x.phone} />}</div>
                        <div className="break-all text-neutral-500">{x.email ?? "—"}</div>
                      </td>
                      <td className="px-3 py-2.5 text-xs leading-snug text-neutral-500">{shortDate(x.createdAt)}</td>
                      {fin.priced && <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums">{owed.get(personKey(x.fullName, x.clubName)) ?? "0"}</td>}
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <StatusChips id={x.id} status={x.status} compact />
                          <form action={deleteRegistration}>
                            <input type="hidden" name="id" value={x.id} />
                            <DeleteButton icon message={`წაიშალოს ${x.fullName}? ეს მოქმედება ვერ გაუქმდება.`} />
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 lg:hidden">
              {list.length === 0 && <p className={`${card} text-center text-sm text-neutral-500`}>ჩანაწერები ვერ მოიძებნა.</p>}
              {list.map((x) => <RegCard key={x.id} x={x} amount={fin.priced ? owed.get(personKey(x.fullName, x.clubName)) ?? "0" : undefined} />)}
            </div>
          </section>
        );
      })()}

      {tab === "judges" && (() => {
        const cat = sp.cat === "1" || sp.cat === "2" || sp.cat === "3" ? Number(sp.cat) : null;
        const all = s.registrations.filter((x) => x.role === "JUDGE");
        const list = all
          .filter((x) => !cat || x.examCategory === cat)
          .sort((a, b) => (b.examCategory ?? 0) - (a.examCategory ?? 0) || a.fullName.localeCompare(b.fullName, "ka"));
        const count = (c: number) => all.filter((x) => x.examCategory === c).length;
        const chip = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 bg-white hover:bg-neutral-50"}`;
        return (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Link href={tabHref("judges")} className={chip(!cat)}>ყველა · {all.length}</Link>
                {[3, 2, 1].map((c) => (
                  <Link key={c} href={`${tabHref("judges")}&cat=${c}`} className={chip(cat === c)}>{c} კატეგორია · {count(c)}</Link>
                ))}
              </div>
              <a target="_blank" rel="noopener" href={pdf("judges")} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-sm transition hover:border-[#7a1620] hover:text-[#7a1620]">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14" /></svg>
                PDF · სამსაჯო გამოცდა
              </a>
            </div>
            <div className="hidden overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm lg:block">
              <table className="w-full table-fixed text-sm">
                <colgroup>
                  <col className="w-[28%]" />
                  <col className="w-[14%]" />
                  <col className="w-[28%]" />
                  <col className="w-[13%]" />
                  <col className="w-[92px]" />
                </colgroup>
                <thead className="bg-neutral-50 text-left text-[12px] font-semibold text-neutral-500">
                  <tr><th className="px-3 py-2.5">მსაჯი</th><th className="px-3 py-2.5">გამოცდა</th><th className="px-3 py-2.5">კონტაქტი</th><th className="px-3 py-2.5">რეგისტრაცია</th><th className="px-3 py-2.5">სტატუსი</th></tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {list.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-neutral-500">ჩანაწერები ვერ მოიძებნა.</td></tr>}
                  {list.map((x) => (
                    <tr key={x.id} className="align-middle">
                      <td className="break-words px-3 py-2.5 font-medium leading-snug">{x.fullName}</td>
                      <td className="px-3 py-2.5"><span className="rounded-full border border-neutral-300 px-2 py-0.5 text-xs">{x.examCategory ? examLabel(x.examCategory) : "—"}</span></td>
                      <td className="px-3 py-2.5 text-xs">
                        <div className="flex items-center gap-1.5 tabular-nums">{x.phone ?? "—"}{x.phone && <SmsButton id={x.id} name={x.fullName} phone={x.phone} />}</div>
                        <div className="break-all text-neutral-500">{x.email ?? "—"}</div>
                      </td>
                      <td className="px-3 py-2.5 text-xs leading-snug text-neutral-500">{shortDate(x.createdAt)}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <StatusChips id={x.id} status={x.status} compact />
                          <form action={deleteRegistration}>
                            <input type="hidden" name="id" value={x.id} />
                            <DeleteButton icon message={`წაიშალოს ${x.fullName}? ეს მოქმედება ვერ გაუქმდება.`} />
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 lg:hidden">
              {list.length === 0 && <p className={`${card} text-center text-sm text-neutral-500`}>ჩანაწერები ვერ მოიძებნა.</p>}
              {list.map((x) => <RegCard key={x.id} x={x} />)}
            </div>
          </section>
        );
      })()}

      {tab === "requests" && (
        <section id="requests" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-600">
            <h2 className="text-lg font-semibold text-neutral-900">
              ინდივიდუალური გაკვეთილის მოთხოვნები ({s.requests.length})
              <span className="ml-2 rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">{t.requestsByStatus.SCHEDULED} დაგეგმილი</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <a target="_blank" rel="noopener" href={pdf("slots")} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-sm transition hover:border-[#7a1620] hover:text-[#7a1620]"><svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14" /></svg>PDF · ყველა ინდივიდუალური</a>
              <form action={emailFullSchedule}>
                <input type="hidden" name="seminarId" value={s.id} />
                <button className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 shadow-sm transition hover:border-[#7a1620] hover:text-[#7a1620]"><svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>ცხრილი მეილზე</button>
              </form>
            </div>
          </div>
          <p className="text-sm text-neutral-500">დროებს, ლექტორსა და დარბაზს კალენდარში წყვეტთ — „📅 კალენდარში“ ღილაკი გახსნის ამ წყვილს. დეტალებში ხელით რედაქტირებაა.</p>
          {s.requests.length === 0 && <p className={`${card} text-sm text-neutral-500`}>მოთხოვნები ჯერ არ არის.</p>}
          <div className="space-y-2">
            {s.requests.map((q) => {
              const initial = (q.lessonSlots.length ? q.lessonSlots : q.scheduledStart && q.scheduledEnd ? [{ startsAt: q.scheduledStart, endsAt: q.scheduledEnd, coachId: q.coachId, hallId: null as string | null }] : []).map((l) => ({ s: toTbilisiInput(l.startsAt), e: toTbilisiInput(l.endsAt), c: l.coachId ?? "", h: l.hallId ?? "" }));
              const stBadge: Record<string, string> = { PENDING: "bg-amber-100 text-amber-800", SCHEDULED: "bg-green-100 text-green-800", DECLINED: "bg-red-100 text-red-800", CANCELLED: "bg-neutral-200 text-neutral-600" };
              const placed = q.lessonSlots.length;
              const calHref = `/seminar-calendar/${s.id}?view=ind&focus=${q.id}`;
              const act = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-800 shadow-sm transition hover:border-[#7a1620] hover:text-[#7a1620]";
              return (
                <details key={q.id} id={`req-${q.id}`} className="group rounded-xl border border-neutral-200 bg-white shadow-sm open:shadow-md">
                  <summary className="grid cursor-pointer list-none [&::-webkit-details-marker]:hidden grid-cols-1 items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.4fr)_auto_auto]">
                    <div className="min-w-0">
                      <div className="font-semibold leading-snug">{q.fullName}{q.partnerName ? <span className="font-normal text-neutral-500"> / {q.partnerName}</span> : null}</div>
                      <div className="truncate text-xs text-neutral-500">{q.clubName ?? "—"} · <span className="tabular-nums">{q.contactPhone ?? "—"}</span></div>
                    </div>
                    <div className="min-w-0 text-xs text-neutral-600">
                      <span className={`mr-2 rounded-full px-2 py-0.5 font-semibold ${placed >= q.lessons && placed > 0 ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{placed}/{q.lessons} გაკვ.</span>
                      {q.lessonSlots.slice(0, 3).map((l) => <span key={l.id} className="mr-2 inline-block whitespace-nowrap tabular-nums">{fmtDay(l.startsAt).split(",")[0]} {fmtTime(l.startsAt)} · {(l.coach ?? q.coach)?.name.split(" ").slice(-1)[0] ?? "—"}{l.hall ? ` · ${l.hall.name}` : ""}</span>)}
                      {q.lessonSlots.length > 3 && <span className="text-neutral-400">+{q.lessonSlots.length - 3}</span>}
                      {placed === 0 && <span className="text-neutral-400">ჯერ არ არის დაგეგმილი</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${stBadge[q.status] ?? ""}`}>{REQUEST_STATUS_LABELS[q.status]}</span>
                      {q.status === "SCHEDULED" && q.email && <span title={q.scheduleSentAt ? `წერილი გაიგზავნა ${fmtDateTime(q.scheduleSentAt)}` : "წერილი ჯერ არ გაგზავნილა"} className={`text-sm ${q.scheduleSentAt ? "text-green-700" : "text-neutral-300"}`}>✉</span>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link href={calHref} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7a1620] px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5e1019]">📅 კალენდარში</Link>
                      <span className={`${act} group-open:border-[#7a1620] group-open:text-[#7a1620]`}>დეტალები ▾</span>
                      <form><input type="hidden" name="id" value={q.id} /><DeleteButton action={deleteRequest} icon title="მოთხოვნის წაშლა" message={`წაიშალოს მოთხოვნა: ${q.fullName ?? ""}? დაგეგმილი გაკვეთილებიც კალენდრიდან გაქრება. ეს მოქმედება ვერ გაუქმდება.`} /></form>
                    </div>
                  </summary>
                  <div className="space-y-4 border-t border-neutral-100 px-4 py-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      <span>{q.email ?? "ელფოსტის გარეშე"}</span><span>·</span><span>მოთხოვნა: {fmtDateTime(q.createdAt)}</span>
                      <span className="flex-1" />
                      <a target="_blank" rel="noopener" href={pdf("request", `&rid=${q.id}`)} className={act}>PDF · ცხრილი</a>
                      {q.status === "SCHEDULED" && q.email && (
                        <form action={resendRequestMail}><input type="hidden" name="id" value={q.id} /><button className={act}>{q.scheduleSentAt ? "ხელახლა გაგზავნა" : "გაგზავნა მეილზე"}</button></form>
                      )}
                    </div>
                    <form action={scheduleRequest} className="space-y-4">
                      <input type="hidden" name="id" value={q.id} />
                      <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
                        <label className={label}>სტატუსი
                          <FormSelect name="status" defaultValue={q.status} options={Object.entries(REQUEST_STATUS_LABELS).map(([k, v]) => ({ value: k, label: v }))} />
                        </label>
                        <label className={label}>შენიშვნა (წერილშიც ჩანს)<input name="adminNote" defaultValue={q.adminNote ?? ""} className={input} /></label>
                      </div>
                      <p className="text-xs text-neutral-500">დროების მოსაწესრიგებლად უმჯობესია გამოიყენოთ <Link href={calHref} className="font-semibold text-[#7a1620] underline">კალენდარი</Link>. აქ ხელით შეგიძლიათ:</p>
                      <LessonFields initial={initial} lessons={q.lessons} coaches={s.coaches.map((c) => ({ value: c.id, label: c.name }))} halls={s.halls.map((h) => ({ value: h.id, label: h.name }))} />
                      <div className="flex gap-2"><button className={btn}>შენახვა</button><DeleteButton action={deleteRequest} message={`წაიშალოს მოთხოვნა: ${q.fullName ?? ""}? ეს მოქმედება ვერ გაუქმდება.`} className="py-2 text-sm" /></div>
                    </form>
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      )}

      {tab === "prices" && (() => {
        const field = "w-full rounded-lg border border-neutral-300 bg-white py-2.5 pl-3 pr-10 text-right text-base font-semibold tabular-nums outline-none transition focus:border-[#7a1620] focus:ring-2 focus:ring-[#7a1620]/15";
        const Money = ({ name, defaultValue, placeholder, aria, sym }: { name: string; defaultValue: number | null; placeholder?: string; aria?: string; sym: string }) => (
          <div className="relative">
            <input name={name} type="number" inputMode="numeric" min={0} step={1} defaultValue={defaultValue ?? ""} placeholder={placeholder ?? "0"} aria-label={aria} className={field} />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-neutral-400">{sym}</span>
          </div>
        );
        const Row = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <div className="text-sm font-medium text-neutral-900">{title}</div>
              {hint && <div className="text-xs text-neutral-500">{hint}</div>}
            </div>
            <div className="w-36 shrink-0 sm:w-44">{children}</div>
          </div>
        );
        const Group = ({ title, sub, action, children }: { title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }) => (
          <section>
            <div className="mb-2 flex flex-wrap items-end justify-between gap-2 px-1">
              <div>
              <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
              {sub && <p className="text-xs text-neutral-500">{sub}</p>}
              </div>
              {action}
            </div>
            <div className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white">{children}</div>
          </section>
        );
        return (
          <form action={updatePrices} className="mx-auto max-w-3xl space-y-6">
            <input type="hidden" name="id" value={s.id} />
            <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold">ფასები და ვალუტა</h2>
                <p className="mt-0.5 text-xs text-neutral-500">ცარიელი = უფასო. ამის მიხედვით ანალიტიკაში ითვლება შემოსავალი და თითო ადამიანის გადასახდელი. გაუქმებული რეგისტრაციები არ ითვლება.</p>
              </div>
              <label className={`${label} w-full sm:w-56`}>ძირითადი ვალუტა
                <FormSelect name="currency" defaultValue={s.currency} options={CURRENCIES.map((c) => ({ value: c, label: CURRENCY_LABEL[c] }))} />
              </label>
            </div>

            <Group title="მონაწილეობა" sub="ერთჯერადი საფასური თითო ადამიანზე" action={<label className="flex items-center gap-2 text-xs font-medium text-neutral-500">ვალუტა<span className="w-40"><FormSelect name="currencyReg" defaultValue={gcur.reg} options={CURRENCIES.map((c) => ({ value: c, label: CURRENCY_LABEL[c] }))} /></span></label>}>
              <Row title="ათლეტი"><Money sym={currencySymbol(gcur.reg)} name="priceAthlete" defaultValue={s.priceAthlete} aria="ათლეტის ფასი" /></Row>
              <Row title="მწვრთნელი"><Money sym={currencySymbol(gcur.reg)} name="priceCoach" defaultValue={s.priceCoach} aria="მწვრთნელის ფასი" /></Row>
              <Row title="მსაჯი"><Money sym={currencySymbol(gcur.reg)} name="priceJudge" defaultValue={s.priceJudge} aria="მსაჯის ფასი" /></Row>
            </Group>

            <Group title="სამსაჯო გამოცდა" sub="ფასი კატეგორიების რაოდენობის მიხედვით" action={<label className="flex items-center gap-2 text-xs font-medium text-neutral-500">ვალუტა<span className="w-40"><FormSelect name="currencyExam" defaultValue={gcur.exam} options={CURRENCIES.map((c) => ({ value: c, label: CURRENCY_LABEL[c] }))} /></span></label>}>
              <Row title="3 კატეგორია"><Money sym={currencySymbol(gcur.exam)} name="priceExam3" defaultValue={s.priceExam3} aria="გამოცდა 3 კატეგორია" /></Row>
              <Row title="2 კატეგორია"><Money sym={currencySymbol(gcur.exam)} name="priceExam2" defaultValue={s.priceExam2} aria="გამოცდა 2 კატეგორია" /></Row>
              <Row title="1 კატეგორია"><Money sym={currencySymbol(gcur.exam)} name="priceExam1" defaultValue={s.priceExam1} aria="გამოცდა 1 კატეგორია" /></Row>
            </Group>

            <Group title="ინდივიდუალური გაკვეთილი" sub="ფასი ერთ გაკვეთილზე. ლექტორს ცალკე ფასი რომ არ აქვს, ნაგულისხმევი ითვლება." action={<label className="flex items-center gap-2 text-xs font-medium text-neutral-500">ვალუტა<span className="w-40"><FormSelect name="currencyIndividual" defaultValue={gcur.individual} options={CURRENCIES.map((c) => ({ value: c, label: CURRENCY_LABEL[c] }))} /></span></label>}>
              <Row title="ნაგულისხმევი ფასი" hint="ყველა ლექტორზე, ვისაც ცალკე ფასი არ აქვს"><Money sym={currencySymbol(gcur.individual)} name="priceIndividual" defaultValue={s.priceIndividual} aria="ინდივიდუალურის ნაგულისხმევი ფასი" /></Row>
              {s.coaches.length === 0 && <p className="px-4 py-3 text-xs text-neutral-500">ლექტორები ჯერ არ არის დამატებული.</p>}
              {s.coaches.map((c) => (
                <Row key={c.id} title={c.name} hint={[c.country, c.discipline ? DISCIPLINE_GE[c.discipline] : null].filter(Boolean).join(" · ") || undefined}>
                  <Money sym={currencySymbol(gcur.individual)} name={`coach_${c.id}`} defaultValue={c.priceIndividual} placeholder={s.priceIndividual != null ? `${s.priceIndividual}` : "ნაგულისხმევი"} aria={`${c.name} — ფასი`} />
                </Row>
              ))}
            </Group>

            <div className="sticky bottom-3 flex justify-end">
              <button className="rounded-lg bg-[#7a1620] px-6 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#5e1019]">შენახვა</button>
            </div>
          </form>
        );
      })()}

      {tab === "manage" && (
        <div className="space-y-10">
      {/* Settings */}
      <form action={updateSeminar} className={`${card} grid gap-4 md:grid-cols-2`}>
        <input type="hidden" name="id" value={s.id} />
        <h2 className="font-semibold md:col-span-2">ძირითადი ინფორმაცია</h2>
        <label className={label}>სახელი *<input name="title" defaultValue={s.title} required className={input} /></label>
        <label className={label}>სახელი (ინგლ.)<input name="titleEn" defaultValue={s.titleEn ?? ""} className={input} /></label>
        <label className={label}>ქალაქი *<input name="city" defaultValue={s.city} required className={input} /></label>
        <label className={label}>ადგილი<input name="venue" defaultValue={s.venue ?? ""} className={input} /></label>
        <label className={label}>დაწყება<input name="startDate" type="date" defaultValue={toTbilisiInput(s.startDate, false)} className={input} /></label>
        <label className={label}>დასრულება<input name="endDate" type="date" defaultValue={toTbilisiInput(s.endDate, false)} className={input} /></label>
        <label className={label}>რეგისტრაციის ბოლო ვადა<input name="registrationDeadline" type="datetime-local" defaultValue={toTbilisiInput(s.registrationDeadline)} className={input} /></label>
        <label className={label}>საკონტაქტო ტელეფონი<input name="contactPhone" defaultValue={s.contactPhone ?? ""} className={input} /></label>
        <label className={`${label} md:col-span-2`}>აღწერა<textarea name="description" rows={3} defaultValue={s.description ?? ""} className={input} /></label>
        <label className={`${label} md:col-span-2`}>ორგანიზატორი (ხედავს მხოლოდ ამ სემინარს)
          <FormSelect name="organizerId" defaultValue={s.organizerId ?? ""} options={[{ value: "", label: "— არ არის მიბმული —" }, ...organizers.map((o) => ({ value: o.id, label: `${o.name} · ${o.email}` }))]} />
          <span className="mt-1 block normal-case tracking-normal text-neutral-400">ანგარიში ჯერ შექმენით: მომხმარებლები → ახალი თანამშრომელი → როლი „სემინარის ორგანიზატორი“.</span>
        </label>
        <div className="flex flex-wrap gap-6 text-sm md:col-span-2">
          <label className="flex items-center gap-2"><input type="checkbox" name="isPublished" defaultChecked={s.isPublished} /> გამოქვეყნებული (საჯაროდ ჩანს)</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="registrationOpen" defaultChecked={s.registrationOpen} /> რეგისტრაცია ღიაა</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="individualOpen" defaultChecked={s.individualOpen} /> ინდივიდუალურის მოთხოვნა ღიაა</label>
        </div>
        <div className="md:col-span-2"><button className={btn}>შენახვა</button></div>
      </form>

      {/* Coaches */}
      <section id="coaches" className="space-y-3">
        <h2 className="text-[17px] font-bold text-neutral-900">ლექტორები</h2>
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <ul className="h-fit divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm">
            {s.coaches.length === 0 && <li className="px-4 py-4 text-sm text-neutral-500">ლექტორები ჯერ არ არის.</li>}
            {s.coaches.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-neutral-500">{[c.nameEn, c.country, c.discipline ? DISCIPLINE_GE[c.discipline] : null].filter(Boolean).join(" · ")}</div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <form action={deleteCoach}><input type="hidden" name="id" value={c.id} /><button className="text-xs text-red-700 underline">წაშლა</button></form>
                </div>
              </li>
            ))}
          </ul>
          <form action={addCoach} className={`${card} space-y-3`}>
            <input type="hidden" name="seminarId" value={s.id} />
            <label className={label}>სახელი *<input name="name" required className={input} /></label>
            <label className={label}>სახელი (ინგლ.)<input name="nameEn" className={input} /></label>
            <label className={label}>ქვეყანა<input name="country" className={input} /></label>
            <label className={label}>მიმართულება
              <FormSelect name="discipline" defaultValue="" options={[{ value: "", label: "ორივე / არ არის მითითებული" }, { value: "STANDARD", label: DISCIPLINE_GE.STANDARD }, { value: "LATIN", label: DISCIPLINE_GE.LATIN }]} />
            </label>
            <label className={label}>ინდივიდუალურის ფასი ({cur} / გაკვეთილი)<input name="priceIndividual" type="number" min={0} step={1} className={input} /></label>
            <label className={label}>ფოტოს ბმული<input name="photoUrl" className={input} /></label>
            <label className={label}>ბიო<textarea name="bio" rows={2} className={input} /></label>
            <button className={btn}>დამატება</button>
          </form>
        </div>
      </section>

      <form action={deleteSeminar} className="border-t border-neutral-200 pt-6">
        <input type="hidden" name="id" value={s.id} />
        <button className="text-sm text-red-700 underline">სემინარის წაშლა (ყველა რეგისტრაციასთან ერთად)</button>
      </form>
        </div>
      )}
    </div>
  );
}
