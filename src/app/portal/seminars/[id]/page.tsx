import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCapability } from "@/lib/rbac";
import { loadReport, ROLES } from "@/lib/seminar-report";
import {
  DISCIPLINE_GE,
  KIND_LABELS,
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
  addSession,
  deleteCoach,
  deleteSeminar,
  deleteSession,
  generateSlots,
  deleteSlot,
  freeSlot,
  setRegistrationStatus,
  updateSeminar,
} from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "სემინარი · ადმინი" };

const input = "mt-1 w-full rounded border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900";
const label = "text-xs uppercase tracking-wider text-neutral-500";
const btn = "rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700";
const card = "rounded-lg border border-neutral-200 bg-white p-4";

const TABS = [
  ["overview", "ანალიტიკა"],
  ["people", "მონაწილეები"],
  ["studios", "სტუდიები"],
  ["sessions", "სესიები"],
  ["slots", "ინდივიდუალური"],
  ["manage", "მართვა"],
] as const;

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
  searchParams: Promise<{ ok?: string; error?: string; tab?: string; q?: string; role?: string; session?: string; status?: string }>;
}) {
  await requireCapability("SEMINAR_MANAGE");
  const { id } = await params;
  const sp = await searchParams;
  const { ok, error } = sp;
  const tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as (typeof TABS)[number][0]) : "overview";

  const r = await loadReport(id);
  if (!r) notFound();
  const s = r.seminar;
  const t = r.totals;

  const pendingRegs = t.status.PENDING;
  const bookedSlots = t.slotsBooked;
  const pdf = (type: string, extra = "") => `/portal/seminars/${s.id}/pdf?type=${type}${extra}`;
  const tabHref = (k: string) => `/portal/seminars/${s.id}?tab=${k}`;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-3">
        <Link href="/portal/seminars" className="text-sm text-neutral-500 hover:text-neutral-900">← სემინარები</Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">{s.title}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
              <span>{s.city}</span><span>·</span><span>{fmtDay(s.startDate)} – {fmtDay(s.endDate)}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.isPublished ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{s.isPublished ? "გამოქვეყნებული" : "დრაფტი"}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.registrationOpen ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-700"}`}>რეგისტრაცია {s.registrationOpen ? "ღიაა" : "დახურულია"}</span>
            </div>
          </div>
          <Link href={`/seminars/${s.slug}`} className={btn} target="_blank">საჯარო გვერდი{s.isPublished ? "" : " (preview)"} ↗</Link>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">PDF</span>
          <a className="rounded border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50" href={pdf("summary")}>ანალიტიკური ანგარიში</a>
          <a className="rounded border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50" href={pdf("participants")}>ყველა მონაწილე</a>
          <a className="rounded border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50" href={pdf("studios")}>სტუდიები</a>
          <a className="rounded border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50" href={pdf("sessions")}>სესიების უწყისები</a>
          <a className="rounded border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50" href={pdf("slots")}>ინდივიდუალურის გრაფიკი</a>
          <a className="rounded bg-neutral-900 px-3 py-1.5 font-medium text-white hover:bg-neutral-700" href={pdf("full")}>სრული ანგარიში</a>
          <span className="mx-1 h-5 w-px bg-neutral-200" />
          <a className="text-neutral-600 underline" href={`/portal/seminars/${s.id}/export`}>CSV</a>
        </div>

        {ok && <p className="rounded border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">შენახულია.</p>}
        {error && <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">გადაამოწმეთ შევსებული ველები (დრო/დასრულება დაწყების შემდეგ უნდა იყოს).</p>}

        <nav className="flex gap-1 overflow-x-auto border-b border-neutral-200">
          {TABS.map(([k, l]) => (
            <Link
              key={k}
              href={tabHref(k)}
              className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${tab === k ? "border-[#7a1620] text-[#7a1620]" : "border-transparent text-neutral-500 hover:text-neutral-900"}`}
            >
              {l}
              {k === "people" && <span className="ml-1.5 rounded-full bg-neutral-100 px-1.5 text-[11px] text-neutral-600">{t.regs}</span>}
              {k === "studios" && <span className="ml-1.5 rounded-full bg-neutral-100 px-1.5 text-[11px] text-neutral-600">{t.studios}</span>}
              {k === "slots" && <span className="ml-1.5 rounded-full bg-neutral-100 px-1.5 text-[11px] text-neutral-600">{t.slotsBooked}/{t.slotsTotal}</span>}
            </Link>
          ))}
        </nav>
      </div>

      {tab === "overview" && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi accent label="უნიკალური მონაწილე" value={t.people} sub={`${t.regs} რეგისტრაცია სესიებზე`} />
            <Kpi label="ათლეტი" value={t.byRole.ATHLETE} />
            <Kpi label="ტრენერი" value={t.byRole.COACH} />
            <Kpi label="მსაჯი" value={t.byRole.JUDGE} />
            <Kpi label="სტუდია / კლუბი" value={t.studios} />
            <Kpi label="განხილვაში" value={pendingRegs} sub={`მოლოდინში: ${t.status.WAITLIST}`} />
            <Kpi label="ინდივიდუალური დაჯავშნა" value={`${t.slotsBooked} / ${t.slotsTotal}`} />
            <Kpi label="ჯგუფების შევსება" value={t.fill === null ? "—" : `${t.fill}%`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className={card}>
              <h3 className="mb-3 font-semibold">მონაწილეები როლის მიხედვით</h3>
              <div className="space-y-3">
                {ROLES.map((role) => (
                  <div key={role}>
                    <div className="mb-1 flex justify-between text-sm"><span>{ROLE_LABELS[role]}</span><span className="font-semibold tabular-nums">{t.byRole[role]}</span></div>
                    <Bar pct={t.people ? (t.byRole[role] / t.people) * 100 : 0} color={ROLE_COLOR[role]} />
                  </div>
                ))}
              </div>
            </div>
            <div className={card}>
              <h3 className="mb-3 font-semibold">რეგისტრაციების სტატუსი</h3>
              <div className="space-y-3">
                {(Object.keys(t.status) as (keyof typeof t.status)[]).map((k) => (
                  <div key={k}>
                    <div className="mb-1 flex justify-between text-sm"><span>{REG_STATUS_LABELS[k]}</span><span className="font-semibold tabular-nums">{t.status[k]}</span></div>
                    <Bar pct={t.regs ? (t.status[k] / t.regs) * 100 : 0} color={k === "CONFIRMED" ? "bg-green-600" : k === "PENDING" ? "bg-amber-500" : k === "WAITLIST" ? "bg-sky-500" : "bg-neutral-400"} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={card}>
            <h3 className="mb-3 font-semibold">სესიების შევსება</h3>
            <div className="divide-y divide-neutral-100">
              {r.sessions.length === 0 && <p className="py-2 text-sm text-neutral-500">სესიები არ არის.</p>}
              {r.sessions.map((x) => (
                <div key={x.id} className="grid gap-2 py-2.5 md:grid-cols-[1fr_200px_90px] md:items-center">
                  <div>
                    <div className="text-sm font-medium">{x.title}</div>
                    <div className="text-xs text-neutral-500">{KIND_LABELS[x.kind]} · {fmtDateTime(x.startsAt)}{x.coach ? ` · ${x.coach.name}` : ""}</div>
                  </div>
                  {x.capacity ? <Bar pct={x.fill ?? 0} /> : <span className="text-xs text-neutral-400">ლიმიტის გარეშე</span>}
                  <div className="text-right text-sm tabular-nums"><b>{x.taken}</b>{x.capacity ? ` / ${x.capacity}` : ""}{x.waitlist > 0 && <span className="ml-1 text-xs text-sky-700">+{x.waitlist} ლოდ.</span>}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className={card}>
              <h3 className="mb-3 font-semibold">ტოპ სტუდიები</h3>
              <div className="space-y-2.5">
                {r.studios.length === 0 && <p className="text-sm text-neutral-500">ჯერ არავინ დარეგისტრირებულა.</p>}
                {r.studios.slice(0, 8).map((st) => (
                  <div key={st.key}>
                    <div className="mb-1 flex justify-between text-sm"><span className="truncate pr-2">{st.name}</span><span className="font-semibold tabular-nums">{st.people.length}</span></div>
                    <Bar pct={(st.people.length / (r.studios[0].people.length || 1)) * 100} />
                  </div>
                ))}
                {r.studios.length > 8 && <Link href={tabHref("studios")} className="block pt-1 text-sm underline">ყველა სტუდია ({r.studios.length}) →</Link>}
              </div>
            </div>
            <div className={card}>
              <h3 className="mb-3 font-semibold">ინდივიდუალური გაკვეთილები ლექტორებით</h3>
              <div className="space-y-3">
                {r.coachSlots.map((c) => (
                  <div key={c.coach.id}>
                    <div className="mb-1 flex justify-between text-sm"><span className="truncate pr-2">{c.coach.name}</span><span className="tabular-nums"><b>{c.booked}</b> / {c.total}</span></div>
                    <Bar pct={c.total ? (c.booked / c.total) * 100 : 0} color="bg-sky-600" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={card}>
            <h3 className="mb-3 font-semibold">რეგისტრაციის დინამიკა</h3>
            {r.timeline.length === 0 ? <p className="text-sm text-neutral-500">ჯერ მონაცემები არ არის.</p> : (
              <div className="flex h-40 items-end gap-2 overflow-x-auto">
                {(() => {
                  const max = Math.max(...r.timeline.map((x) => x.regs + x.slots), 1);
                  return r.timeline.map((x) => (
                    <div key={x.day} className="flex min-w-[44px] flex-1 flex-col items-center justify-end gap-1" title={`${x.day}: ${x.regs} სესიაზე, ${x.slots} ინდივიდუალური`}>
                      <span className="text-[11px] font-semibold tabular-nums">{x.regs + x.slots}</span>
                      <div className="flex w-full flex-col justify-end overflow-hidden rounded-t" style={{ height: `${((x.regs + x.slots) / max) * 100}px` }}>
                        <div className="bg-sky-600" style={{ flex: x.slots }} />
                        <div className="bg-[#7a1620]" style={{ flex: x.regs }} />
                      </div>
                      <span className="text-[10px] text-neutral-500">{x.day.slice(5).replace("-", ".")}</span>
                    </div>
                  ));
                })()}
              </div>
            )}
            <div className="mt-2 flex gap-4 text-xs text-neutral-500"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#7a1620]" />სესიებზე</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-sky-600" />ინდივიდუალური</span></div>
          </div>
        </div>
      )}

      {tab === "people" && (() => {
        const q = (sp.q ?? "").trim().toLowerCase();
        const list = s.registrations.filter((x) =>
          (!sp.role || x.role === sp.role) &&
          (!sp.session || x.sessionId === sp.session) &&
          (!sp.status || x.status === sp.status) &&
          (!q || `${x.fullName} ${x.clubName ?? ""} ${x.phone ?? ""}`.toLowerCase().includes(q)),
        ).sort((a, b) => a.fullName.localeCompare(b.fullName, "ka"));
        return (
          <section className="space-y-4">
            <form className={`${card} grid gap-3 md:grid-cols-[1.4fr_1fr_1.4fr_1fr_auto] md:items-end`} action={`/portal/seminars/${s.id}`}>
              <input type="hidden" name="tab" value="people" />
              <label className={label}>ძებნა<input name="q" defaultValue={sp.q ?? ""} placeholder="სახელი, სტუდია, ტელეფონი" className={input} /></label>
              <label className={label}>როლი
                <select name="role" defaultValue={sp.role ?? ""} className={input}>
                  <option value="">ყველა</option>
                  {ROLES.map((x) => <option key={x} value={x}>{ROLE_LABELS[x]}</option>)}
                </select>
              </label>
              <label className={label}>სესია
                <select name="session" defaultValue={sp.session ?? ""} className={input}>
                  <option value="">ყველა</option>
                  {r.sessions.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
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
                {ROLES.map((x) => <a key={x} className="underline" href={pdf("participants", `&role=${x}`)}>PDF · {ROLE_LABELS[x]}</a>)}
              </span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500">
                  <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">სახელი</th><th className="px-3 py-2">როლი</th><th className="px-3 py-2">სტუდია</th><th className="px-3 py-2">ტელეფონი</th><th className="px-3 py-2">სესია</th><th className="px-3 py-2">დრო</th><th className="px-3 py-2">სტატუსი</th></tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {list.length === 0 && <tr><td colSpan={8} className="px-3 py-6 text-center text-neutral-500">ჩანაწერები ვერ მოიძებნა.</td></tr>}
                  {list.map((x, i) => (
                    <tr key={x.id}>
                      <td className="px-3 py-2 text-xs text-neutral-400">{i + 1}</td>
                      <td className="px-3 py-2 font-medium">{x.fullName}</td>
                      <td className="px-3 py-2"><span className={`rounded-full border px-2 py-0.5 text-xs ${ROLE_BADGE[x.role]}`}>{ROLE_LABELS[x.role]}</span></td>
                      <td className="px-3 py-2">{x.clubName ?? "—"}</td>
                      <td className="px-3 py-2 text-xs tabular-nums">{x.phone ?? "—"}</td>
                      <td className="px-3 py-2">{x.session.title}</td>
                      <td className="px-3 py-2 text-xs text-neutral-500 whitespace-nowrap">{fmtDateTime(x.session.startsAt)}</td>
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
          </section>
        );
      })()}

      {tab === "studios" && (
        <section className="space-y-4">
          <div className="flex items-center justify-between text-sm text-neutral-600">
            <span><b>{r.studios.length}</b> სტუდია / კლუბი · <b>{t.people}</b> ადამიანი</span>
            <a className="underline" href={pdf("studios")}>PDF ჩამოტვირთვა</a>
          </div>
          {r.studios.length === 0 && <p className={`${card} text-sm text-neutral-500`}>ჯერ არავინ დარეგისტრირებულა.</p>}
          {r.studios.map((st) => (
            <details key={st.key} className="group rounded-lg border border-neutral-200 bg-white" open={r.studios.length <= 4}>
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="font-semibold">{st.name}</div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 font-medium text-white">{st.people.length} ადამიანი</span>
                  {ROLES.map((x) => st.byRole[x] > 0 && <span key={x} className={`rounded-full border px-2 py-0.5 ${ROLE_BADGE[x]}`}>{ROLE_LABELS[x]} {st.byRole[x]}</span>)}
                  {st.slots > 0 && <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-800">ინდივ. {st.slots}</span>}
                </div>
              </summary>
              <div className="border-t border-neutral-100 px-4 py-2">
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-neutral-50">
                    {st.people.map((p) => (
                      <tr key={p.key}>
                        <td className="py-1.5 pr-3 font-medium">{p.name}</td>
                        <td className="py-1.5 pr-3">{[...p.roles].map((x) => <span key={x} className={`mr-1 rounded-full border px-2 py-0.5 text-xs ${ROLE_BADGE[x]}`}>{ROLE_LABELS[x]}</span>)}</td>
                        <td className="py-1.5 pr-3 text-xs tabular-nums text-neutral-500">{p.phone || "—"}</td>
                        <td className="py-1.5 text-xs text-neutral-500">{p.regs.filter((x) => x.status !== "CANCELLED").length} სესია{p.slots.length ? ` · ${p.slots.length} ინდივ.` : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ))}
        </section>
      )}

      {tab === "sessions" && (
        <section className="space-y-4">
          <div className="flex items-center justify-between text-sm text-neutral-600">
            <span>{r.sessions.length} სესია</span>
            <a className="underline" href={pdf("sessions")}>PDF · ყველა უწყისი</a>
          </div>
          {r.sessions.map((x) => (
            <details key={x.id} className="rounded-lg border border-neutral-200 bg-white">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-semibold">{x.title}</div>
                  <div className="text-xs text-neutral-500">{KIND_LABELS[x.kind]} · {fmtDateTime(x.startsAt)}–{fmtTime(x.endsAt)}{x.room ? ` · ${x.room}` : ""}{x.coach ? ` · ${x.coach.name}` : ""}</div>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 font-medium text-white tabular-nums">{x.taken}{x.capacity ? ` / ${x.capacity}` : ""}</span>
                  {x.waitlist > 0 && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-800">მოლოდინში {x.waitlist}</span>}
                  <a className="underline" href={pdf("sessions", `&session=${x.id}`)}>PDF უწყისი</a>
                </div>
              </summary>
              <div className="border-t border-neutral-100 px-4 py-2">
                {x.regs.length === 0 ? <p className="py-2 text-sm text-neutral-500">ჯერ არავინ.</p> : (
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-neutral-50">
                      {x.regs.map((q, i) => (
                        <tr key={q.id}>
                          <td className="w-8 py-1.5 text-xs text-neutral-400">{i + 1}</td>
                          <td className="py-1.5 pr-3 font-medium">{q.fullName}</td>
                          <td className="py-1.5 pr-3">{q.clubName ?? "—"}</td>
                          <td className="py-1.5 pr-3"><span className={`rounded-full border px-2 py-0.5 text-xs ${ROLE_BADGE[q.role]}`}>{ROLE_LABELS[q.role]}</span></td>
                          <td className="py-1.5 text-xs"><span className={`rounded border px-2 py-0.5 ${REG_STATUS_STYLE[q.status]}`}>{REG_STATUS_LABELS[q.status]}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </details>
          ))}
        </section>
      )}

      {tab === "slots" && (
        <div className="space-y-4">
          <div className="text-right text-sm"><a className="underline" href={pdf("slots")}>PDF · გრაფიკი</a></div>
      <section id="slots" className="space-y-3">
        <h2 className="text-lg font-semibold">
          ინდივიდუალური გაკვეთილების დროები ({s.slots.length})
          <span className="ml-2 rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">{bookedSlots} დაჯავშნილი</span>
        </h2>
        <form action={generateSlots} className={`${card} grid gap-3 md:grid-cols-4 md:items-end`}>
          <input type="hidden" name="seminarId" value={s.id} />
          <label className={label}>ლექტორი *
            <select name="coachId" required className={input} defaultValue="">
              <option value="" disabled>აირჩიეთ…</option>
              {s.coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className={label}>დღე *<input name="day" type="date" required defaultValue={toTbilisiInput(s.startDate, false)} className={input} /></label>
          <label className={label}>დან *<input name="from" type="time" required defaultValue="09:00" className={input} /></label>
          <label className={label}>მდე *<input name="to" type="time" required defaultValue="12:00" className={input} /></label>
          <label className={label}>გაკვეთილი (წთ)<input name="minutes" type="number" min="10" defaultValue="45" className={input} /></label>
          <label className={label}>შესვენება (წთ)<input name="gap" type="number" min="0" defaultValue="0" className={input} /></label>
          <label className={label}>დარბაზი<input name="room" className={input} /></label>
          <button className={btn}>დროების შექმნა</button>
          <p className="text-xs text-neutral-500 md:col-span-4">მაგ. 09:00–12:00 და 45 წთ → 09:00, 09:45, 10:30, 11:15. ერთდროულად მაქს. 40.</p>
        </form>
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500">
              <tr><th className="px-3 py-2">დრო</th><th className="px-3 py-2">ლექტორი</th><th className="px-3 py-2">დაჯავშნა</th><th className="px-3 py-2">კონტაქტი</th><th className="px-3 py-2"></th></tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {s.slots.length === 0 && <tr><td colSpan={5} className="px-3 py-4 text-neutral-500">დროები ჯერ არ არის.</td></tr>}
              {s.slots.map((x) => (
                <tr key={x.id} className={x.bookedAt ? "bg-green-50/50" : ""}>
                  <td className="px-3 py-2 whitespace-nowrap">{fmtDateTime(x.startsAt)}–{fmtDateTime(x.endsAt).split(", ")[1]}</td>
                  <td className="px-3 py-2">{x.coach.name}</td>
                  <td className="px-3 py-2">
                    {x.bookedAt ? (
                      <>
                        <span className="font-medium">{x.fullName}</span>
                        <div className="text-xs text-neutral-500">{[x.clubName, x.partnerName ? `პარტნიორი: ${x.partnerName}` : null, x.discipline ? DISCIPLINE_GE[x.discipline] : null, x.note].filter(Boolean).join(" · ")}</div>
                      </>
                    ) : <span className="text-neutral-400">თავისუფალია</span>}
                  </td>
                  <td className="px-3 py-2 text-xs">{x.phone}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {x.bookedAt && (
                      <form action={freeSlot} className="inline"><input type="hidden" name="id" value={x.id} /><button className="mr-3 text-xs underline">გათავისუფლება</button></form>
                    )}
                    <form action={deleteSlot} className="inline"><input type="hidden" name="id" value={x.id} /><button className="text-xs text-red-700 underline">წაშლა</button></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

        </div>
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
                <form action={deleteCoach}><input type="hidden" name="id" value={c.id} /><button className="text-xs text-red-700 underline">წაშლა</button></form>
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
            <label className={label}>ფოტოს ბმული<input name="photoUrl" className={input} /></label>
            <label className={label}>ბიო<textarea name="bio" rows={2} className={input} /></label>
            <button className={btn}>დამატება</button>
          </form>
        </div>
      </section>

      {/* Sessions */}
      <section id="sessions" className="space-y-3">
        <h2 className="text-lg font-semibold">გრაფიკი (სესიები)</h2>
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <ul className="h-fit divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-white">
            {s.sessions.length === 0 && <li className="px-4 py-4 text-sm text-neutral-500">სესიები ჯერ არ არის.</li>}
            {s.sessions.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-medium">{x.title}</div>
                  <div className="text-xs text-neutral-500">
                    {KIND_LABELS[x.kind]} · {fmtDateTime(x.startsAt)} · {(r.sessions.find((q) => q.id === x.id)?.taken ?? 0)} რეგისტრ.{x.capacity ? ` / ${x.capacity}` : ""}{x.coach ? ` · ${x.coach.name}` : ""}
                  </div>
                </div>
                <form action={deleteSession}><input type="hidden" name="id" value={x.id} /><button className="text-xs text-red-700 underline">წაშლა</button></form>
              </li>
            ))}
          </ul>
          <form action={addSession} className={`${card} space-y-3`}>
            <input type="hidden" name="seminarId" value={s.id} />
            <label className={label}>სათაური *<input name="title" required placeholder="მაგ. Standard — ჯგუფი A" className={input} /></label>
            <label className={label}>ტიპი
              <select name="kind" className={input} defaultValue="GROUP_MASTERCLASS">
                {Object.entries(KIND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className={label}>მიმართულება
              <select name="discipline" className={input} defaultValue="">
                <option value="">—</option>
                <option value="STANDARD">{DISCIPLINE_GE.STANDARD}</option>
                <option value="LATIN">{DISCIPLINE_GE.LATIN}</option>
              </select>
            </label>
            <label className={label}>ლექტორი
              <select name="coachId" className={input} defaultValue="">
                <option value="">—</option>
                {s.coaches.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={label}>დაწყება *<input name="startsAt" type="datetime-local" required defaultValue={toTbilisiInput(s.startDate).slice(0, 11) + "10:00"} className={input} /></label>
              <label className={label}>დასრულება *<input name="endsAt" type="datetime-local" required defaultValue={toTbilisiInput(s.startDate).slice(0, 11) + "11:30"} className={input} /></label>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <label className={label}>დარბაზი<input name="room" className={input} /></label>
              <label className={label}>ადგილები<input name="capacity" type="number" min="1" className={input} /></label>
              <label className={label}>ფასი ₾<input name="priceGel" type="number" min="0" className={input} /></label>
            </div>
            <label className={label}>შენიშვნა<input name="notes" className={input} /></label>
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
