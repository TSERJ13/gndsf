import Link from "next/link";
import { notFound } from "next/navigation";
import ReportsMenu from "./ReportsMenu";
import { loadReport, personKey, ROLES } from "@/lib/seminar-report";
import {
  DISCIPLINE_GE,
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
  setCoachPrice,
  deleteSeminar,
  scheduleRequest,
  setRegistrationStatus,
  updateSeminar,
} from "../actions";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "სემინარი · ადმინი" };

const input = "mt-1 w-full rounded border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900";
const label = "text-xs uppercase tracking-wider text-neutral-500";
const btn = "rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700";
const card = "rounded-lg border border-neutral-200 bg-white p-4";

const TABS = [
  ["overview", "ანალიტიკა"],
  ["people", "მონაწილეები"],
  ["judges", "სამსაჯო გამოცდა"],
  ["studios", "სტუდიები"],
  ["requests", "ინდივიდუალური მოთხოვნები"],
  ["manage", "მართვა"],
] as const;

const ROLE_HEX: Record<string, string> = { ATHLETE: "#7a1620", COACH: "#f59e0b", JUDGE: "#0284c7" };
const STATUS_HEX: Record<string, string> = { CONFIRMED: "#16a34a", PENDING: "#f59e0b", WAITLIST: "#0ea5e9", CANCELLED: "#a3a3a3" };
const EXAM_HEX: Record<number, string> = { 3: "#7a1620", 2: "#f59e0b", 1: "#0284c7" };
const REQ_HEX: Record<string, string> = { PENDING: "#f59e0b", SCHEDULED: "#16a34a", DECLINED: "#dc2626", CANCELLED: "#a3a3a3" };
const FIN_HEX = ["#7a1620", "#f59e0b", "#0284c7", "#16a34a", "#7c3aed", "#0d9488"];
const STUDIO_HEX = ["#7a1620", "#f59e0b", "#0284c7", "#16a34a", "#7c3aed", "#0d9488", "#e11d48"];
const ROLE_COLOR: Record<string, string> = { ATHLETE: "bg-[#7a1620]", COACH: "bg-amber-500", JUDGE: "bg-sky-600" };
const ROLE_BADGE: Record<string, string> = {
  ATHLETE: "bg-rose-50 text-rose-800 border-rose-200",
  COACH: "bg-amber-50 text-amber-800 border-amber-200",
  JUDGE: "bg-sky-50 text-sky-800 border-sky-200",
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

const GEL = (n: number) => `${n.toLocaleString("ka-GE")} ₾`;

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

type RegLite = { id: string; fullName: string; role: "ATHLETE" | "COACH" | "JUDGE"; clubName: string | null; phone: string | null; email: string | null; status: keyof typeof REG_STATUS_LABELS; examCategory: number | null; createdAt: Date };
function RegCard({ x, amount }: { x: RegLite; amount?: number }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-semibold">{x.fullName}</div>
          {x.clubName && <div className="truncate text-xs text-neutral-500">{x.clubName}</div>}
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] ${ROLE_BADGE[x.role]}`}>
          {x.role === "JUDGE" && x.examCategory ? `${ROLE_LABELS[x.role]} · ${x.examCategory} კატ.` : ROLE_LABELS[x.role]}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-1 text-xs text-neutral-600">
        {x.phone && <div className="flex gap-2"><dt className="w-16 text-neutral-400">ტელეფონი</dt><dd className="tabular-nums"><a href={`tel:${x.phone}`} className="underline-offset-2 hover:underline">{x.phone}</a></dd></div>}
        {x.email && <div className="flex gap-2"><dt className="w-16 text-neutral-400">ელფოსტა</dt><dd className="min-w-0 truncate">{x.email}</dd></div>}
        <div className="flex gap-2"><dt className="w-16 text-neutral-400">დრო</dt><dd>{fmtDateTime(x.createdAt)}</dd></div>
        {amount !== undefined && <div className="flex gap-2"><dt className="w-16 text-neutral-400">გადასახდელი</dt><dd className="font-semibold">{GEL(amount)}</dd></div>}
      </dl>
      <form action={setRegistrationStatus} className="mt-3 flex items-center gap-2">
        <input type="hidden" name="id" value={x.id} />
        <select name="status" defaultValue={x.status} className={`min-w-0 flex-1 rounded-lg border px-2 py-2 text-sm ${REG_STATUS_STYLE[x.status]}`}>
          {Object.entries(REG_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white">OK</button>
      </form>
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
  searchParams: Promise<{ ok?: string; error?: string; tab?: string; q?: string; role?: string; session?: string; status?: string; cat?: string }>;
}) {
  const { id } = await params;
  const { access } = await requireSeminarAccess(id);
  const canManage = access === "manage";
  const sp = await searchParams;
  const { ok, error } = sp;
  const visibleTabs = TABS.filter(([k]) => canManage || k !== "manage");
  const tab = visibleTabs.some(([k]) => k === sp.tab) ? (sp.tab as (typeof TABS)[number][0]) : "overview";

  const r = await loadReport(id);
  if (!r) notFound();
  const s = r.seminar;
  const t = r.totals;

  const pendingRegs = t.status.PENDING;
  const fin = r.finance;
  const realStudios = r.studios.filter((x) => x.key !== "—");
  const byPeople = [...realStudios].sort((a, b) => b.people.length - a.people.length);
  const studioPeopleSegs = [
    ...byPeople.slice(0, 7).map((x, i) => ({ label: x.name, value: x.people.length, color: STUDIO_HEX[i] })),
    ...(byPeople.length > 7 ? [{ label: "სხვები", value: byPeople.slice(7).reduce((n, x) => n + x.people.length, 0), color: "#a3a3a3" }] : []),
  ];
  const byMoney = [...realStudios].sort((a, b) => b.amount - a.amount).filter((x) => x.amount > 0);
  const studioMoneySegs = [
    ...byMoney.slice(0, 6).map((x, i) => ({ label: x.name, value: x.amount, color: STUDIO_HEX[i], note: GEL(x.amount) })),
    ...(byMoney.length > 6 ? [{ label: "სხვები", value: byMoney.slice(6).reduce((n, x) => n + x.amount, 0), color: "#a3a3a3", note: GEL(byMoney.slice(6).reduce((n, x) => n + x.amount, 0)) }] : []),
  ];
  const owed = new Map(r.people.map((x) => [x.key, x.amount]));
  const organizers = canManage ? await db.user.findMany({ where: { role: "SEMINAR_ORGANIZER", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }) : [];
  const pdf = (type: string, extra = "") => `/portal/seminars/${s.id}/pdf?type=${type}${extra}&inline=1`;
  const xlsx = `/portal/seminars/${s.id}/export?format=xlsx`;
  const tabHref = (k: string) => `/portal/seminars/${s.id}?tab=${k}`;

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="space-y-4">
        {canManage && <Link href="/portal/seminars" className="inline-block text-sm text-neutral-500 hover:text-neutral-900">← სემინარები</Link>}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#8a1a26] via-[#5e0f18] to-[#2a0709] p-5 text-white shadow-lg md:p-8">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/[0.06]" />
          <div className="pointer-events-none absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-white/[0.04]" />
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
                      ["participants", "მონაწილეები", "ათლეტები და ტრენერები"],
                      ["judges", "სამსაჯო გამოცდა", "კატეგორიების მიხედვით"],
                      ["slots", "ინდივიდუალური მოთხოვნები", "ლექტორი და დრო"],
                      ["studios", "სტუდიები", "ადამიანები და თანხები"],
                      ["sheet", "ხელმოწერის უწყისი", "დასაბეჭდად"],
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
                </div>
              </ReportsMenu>
              <Link href={`/seminars/${s.slug}`} className="rounded-lg border border-white/30 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10" target="_blank">საჯარო გვერდი{s.isPublished ? "" : " (preview)"} ↗</Link>
            </div>
          </div>
        </div>

        {ok && <p className="rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">შენახულია.</p>}
        {error && <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">გადაამოწმეთ შევსებული ველები (დრო/დასრულება დაწყების შემდეგ უნდა იყოს).</p>}

        <nav className="-mx-1 flex gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1">
          {visibleTabs.map(([k, l]) => {
            const n = k === "people" ? t.byRole.ATHLETE + t.byRole.COACH : k === "judges" ? t.byRole.JUDGE : k === "studios" ? t.studios : k === "requests" ? t.requests : null;
            return (
              <Link
                key={k}
                href={tabHref(k)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition md:px-4 ${tab === k ? "bg-white text-[#7a1620] shadow-sm" : "text-neutral-500 hover:text-neutral-900"}`}
              >
                {l}
                {n !== null && <span className={`rounded-full px-1.5 text-[11px] ${tab === k ? "bg-[#7a1620]/10 text-[#7a1620]" : "bg-white text-neutral-600"}`}>{n}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {tab === "overview" && (
        <div className="space-y-10">
          {/* KPI strip */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Kpi accent label="უნიკალური მონაწილე" value={t.people} sub={`${t.studios} სტუდია / კლუბი`} />
            <Kpi label="ათლეტი" value={t.byRole.ATHLETE} />
            <Kpi label="ტრენერი" value={t.byRole.COACH} />
            <Kpi label="მსაჯი (გამოცდა)" value={t.byRole.JUDGE} sub={`3 კატ.: ${t.examByCategory[3]} · 2 კატ.: ${t.examByCategory[2]} · 1 კატ.: ${t.examByCategory[1]}`} />
            <Kpi label="ინდივიდუალური მოთხოვნა" value={t.requests} sub={`დაგეგმილი: ${t.requestsByStatus.SCHEDULED} · განხილვაში: ${t.requestsByStatus.PENDING}`} />
          </div>

          {pendingRegs > 0 && (
            <Link href={`${tabHref("people")}&status=PENDING`} className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100">
              <span><b>{pendingRegs}</b> რეგისტრაცია ელოდება დადასტურებას</span>
              <span className="shrink-0 font-medium">გახსნა →</span>
            </Link>
          )}

          {/* Studios */}
          <section>
            <SectionTitle title="სტუდიები" sub="ვინ რომელი სტუდიიდან არის დარეგისტრირებული" />
            <div className="grid gap-5 lg:grid-cols-5">
              <div className="lg:col-span-2">
                <Donut
                  title="ადამიანები სტუდიების მიხედვით"
                  center={t.people} centerLabel="ადამიანი"
                  segs={studioPeopleSegs}
                />
              </div>
              <div className={`${card} lg:col-span-3`}>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-semibold">სტუდიების სია</h3>
                  <Link href={tabHref("studios")} className="text-sm text-[#7a1620] underline">დეტალურად →</Link>
                </div>
                <div className="max-h-[360px] space-y-3 overflow-y-auto pr-1">
                  {r.studios.length === 0 && <p className="text-sm text-neutral-500">ჯერ არავინ დარეგისტრირებულა.</p>}
                  {r.studios.map((st, i) => (
                    <div key={st.key}>
                      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2"><i className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STUDIO_HEX[i % STUDIO_HEX.length] }} /><span className="truncate font-medium">{st.name}</span></span>
                        <span className="shrink-0 tabular-nums"><b>{st.people.length}</b> ად.{fin.priced ? <span className="text-neutral-500"> · {GEL(st.amount)}</span> : null}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                        <div className="h-full rounded-full" style={{ width: `${(st.people.length / (r.studios[0]?.people.length || 1)) * 100}%`, background: STUDIO_HEX[i % STUDIO_HEX.length] }} />
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                        {ROLES.map((x) => st.byRole[x] > 0 && <span key={x} className={`rounded-full border px-1.5 py-px ${ROLE_BADGE[x]}`}>{ROLE_LABELS[x]} {st.byRole[x]}</span>)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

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
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Kpi accent label="მოსალოდნელი შემოსავალი" value={GEL(fin.total)} />
                  <Kpi label="დადასტურებული" value={GEL(fin.paid)} />
                  <Kpi label="დარჩენილი" value={GEL(fin.total - fin.paid)} />
                </div>
                <div className="grid gap-5 md:grid-cols-2">
                  <Donut
                    title="შემოსავალი მიმართულებით"
                    center={GEL(fin.total)} centerLabel="სულ"
                    segs={fin.items.map((x, i) => ({ label: x.label, value: x.amount, color: FIN_HEX[i], note: GEL(x.amount) }))}
                  />
                  <Donut
                    title="შემოსავალი სტუდიების მიხედვით"
                    center={GEL(fin.total)} centerLabel="სულ"
                    segs={studioMoneySegs}
                  />
                  {fin.byLecturer.length > 0 && (
                    <Donut
                      title="ინდივიდუალური ლექტორების მიხედვით"
                      center={GEL(fin.byLecturer.reduce((n, x) => n + x.amount, 0))} centerLabel="ინდივიდუალური"
                      segs={fin.byLecturer.map((x, i) => ({ label: `${x.name} · ${x.lessons} გაკვ.`, value: x.amount, color: STUDIO_HEX[i % STUDIO_HEX.length], note: GEL(x.amount) }))}
                    />
                  )}
                </div>
              </div>
            ) : (
              <p className={`${card} text-sm text-neutral-500`}>{canManage ? <>მიუთითეთ ფასები „<Link href={tabHref("manage")} className="underline">მართვა</Link>“ ტაბში — აქ გამოჩნდება შემოსავალი მიმართულებებისა და სტუდიების მიხედვით.</> : "ფასები ჯერ არ არის მითითებული."}</p>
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
          (!sp.role || x.role === sp.role) &&
          (!sp.status || x.status === sp.status) &&
          (!q || `${x.fullName} ${x.clubName ?? ""} ${x.phone ?? ""} ${x.email ?? ""}`.toLowerCase().includes(q)),
        ).sort((a, b) => a.fullName.localeCompare(b.fullName, "ka"));
        return (
          <section className="space-y-4">
            <form className={`${card} grid gap-3 sm:grid-cols-2 md:grid-cols-[1.6fr_1fr_1fr_auto] md:items-end`} action={`/portal/seminars/${s.id}`}>
              <input type="hidden" name="tab" value="people" />
              <label className={label}>ძებნა<input name="q" defaultValue={sp.q ?? ""} placeholder="სახელი, სტუდია, ტელეფონი, ელფოსტა" className={input} /></label>
              <label className={label}>როლი
                <select name="role" defaultValue={sp.role ?? ""} className={input}>
                  <option value="">ყველა</option>
                  {ROLES.filter((x) => x !== "JUDGE").map((x) => <option key={x} value={x}>{ROLE_LABELS[x]}</option>)}
                </select>
              </label>
              <label className={label}>სტატუსი
                <select name="status" defaultValue={sp.status ?? ""} className={input}>
                  <option value="">ყველა</option>
                  {Object.entries(REG_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <div className="flex gap-2"><button className={btn}>ფილტრი</button><Link href={tabHref("people")} className="rounded border border-neutral-300 px-3 py-2 text-sm">გასუფთავება</Link></div>
            </form>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-600">
              <span>ნაპოვნია <b>{list.length}</b> ჩანაწერი</span>
              <span className="flex gap-3">
                {ROLES.filter((x) => x !== "JUDGE").map((x) => <a key={x} className="underline" target="_blank" rel="noopener" href={pdf("participants", `&role=${x}`)}>PDF · {ROLE_LABELS[x]}</a>)}
              </span>
            </div>
            <div className="hidden overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm md:block">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500">
                  <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">სახელი</th><th className="px-3 py-2">როლი</th><th className="px-3 py-2">სტუდია</th><th className="px-3 py-2">ტელეფონი</th><th className="px-3 py-2">ელფოსტა</th><th className="px-3 py-2">რეგისტრაცია</th>{fin.priced && <th className="px-3 py-2 text-right">გადასახდელი</th>}<th className="px-3 py-2">სტატუსი</th></tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {list.length === 0 && <tr><td colSpan={9} className="px-3 py-6 text-center text-neutral-500">ჩანაწერები ვერ მოიძებნა.</td></tr>}
                  {list.map((x, i) => (
                    <tr key={x.id}>
                      <td className="px-3 py-2 text-xs text-neutral-400">{i + 1}</td>
                      <td className="px-3 py-2 font-medium">{x.fullName}</td>
                      <td className="px-3 py-2"><span className={`rounded-full border px-2 py-0.5 text-xs ${ROLE_BADGE[x.role]}`}>{ROLE_LABELS[x.role]}</span></td>
                      <td className="px-3 py-2">{x.clubName ?? "—"}</td>
                      <td className="px-3 py-2 text-xs tabular-nums">{x.phone ?? "—"}</td>
                      <td className="px-3 py-2 text-xs">{x.email ?? "—"}</td>
                      <td className="px-3 py-2 text-xs text-neutral-500 whitespace-nowrap">{fmtDateTime(x.createdAt)}</td>
                      {fin.priced && <td className="px-3 py-2 text-right text-xs font-semibold tabular-nums">{GEL(owed.get(personKey(x.fullName, x.clubName)) ?? 0)}</td>}
                      <td className="px-3 py-2">
                        <form action={setRegistrationStatus} className="flex items-center gap-2">
                          <input type="hidden" name="id" value={x.id} />
                          <select name="status" defaultValue={x.status} className={`rounded border px-2 py-1 text-xs ${REG_STATUS_STYLE[x.status]}`}>
                            {Object.entries(REG_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                          <button className="text-xs underline">OK</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 md:hidden">
              {list.length === 0 && <p className={`${card} text-center text-sm text-neutral-500`}>ჩანაწერები ვერ მოიძებნა.</p>}
              {list.map((x) => <RegCard key={x.id} x={x} amount={fin.priced ? owed.get(personKey(x.fullName, x.clubName)) ?? 0 : undefined} />)}
            </div>
          </section>
        );
      })()}

      {tab === "studios" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-600">
            <span><b>{r.studios.length}</b> სტუდია / კლუბი · <b>{t.people}</b> ადამიანი{fin.priced && <> · <b>{GEL(fin.total)}</b></>}</span>
            <a className="underline" target="_blank" rel="noopener" href={pdf("studios")}>PDF · სტუდიები</a>
          </div>
          {r.studios.length === 0 && <p className={`${card} text-sm text-neutral-500`}>ჯერ არავინ დარეგისტრირებულა.</p>}
          <div className="grid gap-4 lg:grid-cols-2">
            {r.studios.map((st, i) => (
              <article key={st.key} className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
                <header className="flex items-start gap-3 border-b border-neutral-100 bg-neutral-50/60 px-4 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: STUDIO_HEX[i % STUDIO_HEX.length] }}>
                    {(st.name.trim()[0] ?? "?").toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold">{st.name}</h3>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-full bg-neutral-900 px-2 py-0.5 font-medium text-white">{st.people.length} ადამიანი</span>
                      {ROLES.map((x) => st.byRole[x] > 0 && <span key={x} className={`rounded-full border px-2 py-0.5 ${ROLE_BADGE[x]}`}>{ROLE_LABELS[x]} {st.byRole[x]}</span>)}
                      {st.people.some((p) => p.requests > 0) && <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-800">ინდივ. {st.people.reduce((n, p) => n + p.requests, 0)}</span>}
                    </div>
                  </div>
                  {fin.priced && (
                    <div className="shrink-0 text-right">
                      <div className="text-lg font-bold tabular-nums text-green-800">{GEL(st.amount)}</div>
                      <div className="text-[10px] uppercase tracking-wider text-neutral-400">თანხა</div>
                    </div>
                  )}
                </header>
                <ul className="divide-y divide-neutral-100">
                  {st.people.map((p) => (
                    <li key={p.key} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{p.name}</div>
                        <div className="text-xs tabular-nums text-neutral-400">{p.phone || "—"}{p.exam ? ` · გამოცდა: ${examLabel(p.exam)}` : ""}{p.requests ? " · ინდივიდუალური" : ""}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {[...p.roles].map((x) => <span key={x} className={`rounded-full border px-2 py-0.5 text-[11px] ${ROLE_BADGE[x]}`}>{ROLE_LABELS[x]}</span>)}
                        {fin.priced && p.amount > 0 && <span className="w-16 text-right text-xs font-medium tabular-nums text-neutral-600">{GEL(p.amount)}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === "judges" && (() => {
        const cat = sp.cat === "1" || sp.cat === "2" || sp.cat === "3" ? Number(sp.cat) : null;
        const all = s.registrations.filter((x) => x.role === "JUDGE");
        const list = all
          .filter((x) => !cat || x.examCategory === cat)
          .sort((a, b) => (b.examCategory ?? 0) - (a.examCategory ?? 0) || a.fullName.localeCompare(b.fullName, "ka"));
        const count = (c: number) => all.filter((x) => x.examCategory === c).length;
        return (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2 text-sm">
                <Link href={`${tabHref("judges")}`} className={`rounded-full border px-3 py-1 ${!cat ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 hover:bg-neutral-50"}`}>ყველა · {all.length}</Link>
                {[3, 2, 1].map((c) => (
                  <Link key={c} href={`${tabHref("judges")}&cat=${c}`} className={`rounded-full border px-3 py-1 ${cat === c ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-300 hover:bg-neutral-50"}`}>{c} კატეგორია · {count(c)}</Link>
                ))}
              </div>
              <a className="text-sm underline" target="_blank" rel="noopener" href={pdf("judges")}>PDF · სამსაჯო გამოცდა</a>
            </div>
            <div className="hidden overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm md:block">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500">
                  <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">სახელი</th><th className="px-3 py-2">გამოცდა</th><th className="px-3 py-2">ტელეფონი</th><th className="px-3 py-2">ელფოსტა</th><th className="px-3 py-2">რეგისტრაცია</th><th className="px-3 py-2">სტატუსი</th></tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {list.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-neutral-500">ჩანაწერები ვერ მოიძებნა.</td></tr>}
                  {list.map((x, i) => (
                    <tr key={x.id}>
                      <td className="px-3 py-2 text-xs text-neutral-400">{i + 1}</td>
                      <td className="px-3 py-2 font-medium">{x.fullName}</td>
                      <td className="px-3 py-2"><span className="rounded-full border border-neutral-300 px-2 py-0.5 text-xs">{x.examCategory ? examLabel(x.examCategory) : "—"}</span></td>
                      <td className="px-3 py-2 text-xs tabular-nums">{x.phone ?? "—"}</td>
                      <td className="px-3 py-2 text-xs">{x.email ?? "—"}</td>
                      <td className="px-3 py-2 text-xs text-neutral-500 whitespace-nowrap">{fmtDateTime(x.createdAt)}</td>
                      <td className="px-3 py-2">
                        <form action={setRegistrationStatus} className="flex items-center gap-2">
                          <input type="hidden" name="id" value={x.id} />
                          <select name="status" defaultValue={x.status} className={`rounded border px-2 py-1 text-xs ${REG_STATUS_STYLE[x.status]}`}>
                            {Object.entries(REG_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                          <button className="text-xs underline">OK</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 md:hidden">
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
            <a className="underline" target="_blank" rel="noopener" href={pdf("slots")}>PDF · მოთხოვნები</a>
          </div>
          <p className="text-sm text-neutral-500">რეგისტრანტი მხოლოდ სახელს, სტუდიას, ტელეფონს (SMS-ით დადასტურებულს) და ელფოსტას მიუთითებს. ლექტორსა და დროს თქვენ ადგენთ აქ.</p>
          {s.requests.length === 0 && <p className={`${card} text-sm text-neutral-500`}>მოთხოვნები ჯერ არ არის.</p>}
          <div className="space-y-3">
            {s.requests.map((q) => (
              <form key={q.id} action={scheduleRequest} className={`${card} grid gap-3 md:grid-cols-[1.3fr_1fr_1fr_auto] md:items-end`}>
                <input type="hidden" name="id" value={q.id} />
                <div className="md:row-span-2">
                  <div className="font-medium">{q.fullName}</div>
                  {q.partnerName && <div className="text-xs text-neutral-600">მეწყვილე: <b>{q.partnerName}</b></div>}
                  <div className="text-xs text-neutral-500">{q.clubName ?? "—"}</div>
                  <div className="mt-1 text-xs tabular-nums">{q.contactPhone ?? "—"}{q.email ? ` · ${q.email}` : ""}</div>
                  <div className="mt-1 text-[11px] text-neutral-400">{fmtDateTime(q.createdAt)}</div>
                </div>
                <label className={label}>სტატუსი
                  <select name="status" defaultValue={q.status} className={`${input} ${REG_STATUS_STYLE[q.status]}`}>
                    {Object.entries(REQUEST_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label className={label}>ლექტორი
                  <select name="coachId" defaultValue={q.coachId ?? ""} className={input}>
                    <option value="">—</option>
                    {s.coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <button className={btn}>შენახვა</button>
                <label className={label}>დაწყება<input name="scheduledStart" type="datetime-local" defaultValue={toTbilisiInput(q.scheduledStart)} className={input} /></label>
                <label className={label}>დასრულება<input name="scheduledEnd" type="datetime-local" defaultValue={toTbilisiInput(q.scheduledEnd)} className={input} /></label>
                <label className={label}>შენიშვნა<input name="adminNote" defaultValue={q.adminNote ?? ""} className={input} /></label>
              </form>
            ))}
          </div>
        </section>
      )}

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
          <select name="organizerId" defaultValue={s.organizerId ?? ""} className={input}>
            <option value="">— არ არის მიბმული —</option>
            {organizers.map((o) => <option key={o.id} value={o.id}>{o.name} · {o.email}</option>)}
          </select>
          <span className="mt-1 block normal-case tracking-normal text-neutral-400">ანგარიში ჯერ შექმენით: მომხმარებლები → ახალი თანამშრომელი → როლი „სემინარის ორგანიზატორი“.</span>
        </label>
        <div className="md:col-span-2">
          <h3 className="mb-1 text-sm font-semibold">ფასები (₾)</h3>
          <p className="mb-3 text-xs text-neutral-500">ცარიელი = უფასო. ამის მიხედვით ანალიტიკაში ითვლება შემოსავალი საერთო ჯამში და თითო სტუდიაზე. გაუქმებული რეგისტრაციები არ ითვლება. ინდივიდუალურს თითოეულ ლექტორს ქვემოთ „ლექტორები“ სიაში შეიძლება ცალკე ფასი მიეთითოს; ცარიელი ფასის შემთხვევაში ნაგულისხმევი ფასი ითვლება.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={label}>ათლეტი<input name="priceAthlete" type="number" min={0} step={1} defaultValue={s.priceAthlete ?? ""} className={input} /></label>
            <label className={label}>ტრენერი<input name="priceCoach" type="number" min={0} step={1} defaultValue={s.priceCoach ?? ""} className={input} /></label>
            <label className={label}>ინდივიდუალური (ნაგულისხმევი, 1 გაკვეთილი)<input name="priceIndividual" type="number" min={0} step={1} defaultValue={s.priceIndividual ?? ""} className={input} /></label>
            <label className={label}>გამოცდა — 3 კატეგორია<input name="priceExam3" type="number" min={0} step={1} defaultValue={s.priceExam3 ?? ""} className={input} /></label>
            <label className={label}>გამოცდა — 2 კატეგორია<input name="priceExam2" type="number" min={0} step={1} defaultValue={s.priceExam2 ?? ""} className={input} /></label>
            <label className={label}>გამოცდა — 1 კატეგორია<input name="priceExam1" type="number" min={0} step={1} defaultValue={s.priceExam1 ?? ""} className={input} /></label>
          </div>
        </div>
        <div className="flex flex-wrap gap-6 text-sm md:col-span-2">
          <label className="flex items-center gap-2"><input type="checkbox" name="isPublished" defaultChecked={s.isPublished} /> გამოქვეყნებული (საჯაროდ ჩანს)</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="registrationOpen" defaultChecked={s.registrationOpen} /> რეგისტრაცია ღიაა</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="individualOpen" defaultChecked={s.individualOpen} /> ინდივიდუალურის მოთხოვნა ღიაა</label>
        </div>
        <div className="md:col-span-2"><button className={btn}>შენახვა</button></div>
      </form>

      {/* Coaches */}
      <section id="coaches" className="space-y-3">
        <h2 className="text-lg font-semibold">ლექტორები</h2>
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <ul className="h-fit divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-white">
            {s.coaches.length === 0 && <li className="px-4 py-4 text-sm text-neutral-500">ლექტორები ჯერ არ არის.</li>}
            {s.coaches.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-neutral-500">{[c.nameEn, c.country, c.discipline ? DISCIPLINE_GE[c.discipline] : null].filter(Boolean).join(" · ")}</div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <form action={setCoachPrice} className="flex items-center gap-1.5">
                    <input type="hidden" name="id" value={c.id} />
                    <input name="priceIndividual" type="number" min={0} step={1} defaultValue={c.priceIndividual ?? ""} placeholder={s.priceIndividual != null ? `${s.priceIndividual}` : "ფასი"} aria-label="ინდივიდუალურის ფასი" className="w-20 rounded border border-neutral-300 px-2 py-1 text-sm" />
                    <span className="text-xs text-neutral-400">₾</span>
                    <button className="text-xs underline">OK</button>
                  </form>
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
              <select name="discipline" className={input} defaultValue="">
                <option value="">ორივე / არ არის მითითებული</option>
                <option value="STANDARD">{DISCIPLINE_GE.STANDARD}</option>
                <option value="LATIN">{DISCIPLINE_GE.LATIN}</option>
              </select>
            </label>
            <label className={label}>ინდივიდუალურის ფასი (₾ / გაკვეთილი)<input name="priceIndividual" type="number" min={0} step={1} className={input} /></label>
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
