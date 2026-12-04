import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireCapability } from "@/lib/rbac";
import {
  DISCIPLINE_GE,
  KIND_LABELS,
  REG_STATUS_LABELS,
  REG_STATUS_STYLE,
  REQUEST_STATUS_LABELS,
  ROLE_LABELS,
  fmtDateTime,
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

export default async function AdminSeminar({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireCapability("SEMINAR_MANAGE");
  const { id } = await params;
  const { ok, error } = await searchParams;

  const s = await db.seminar.findUnique({
    where: { id },
    include: {
      coaches: { orderBy: { sortOrder: "asc" } },
      sessions: { include: { coach: true, _count: { select: { registrations: true } } }, orderBy: { startsAt: "asc" } },
      registrations: { include: { session: true }, orderBy: [{ session: { startsAt: "asc" } }, { createdAt: "asc" }] },
      slots: { include: { coach: true }, orderBy: [{ startsAt: "asc" }] },
    },
  });
  if (!s) notFound();

  const pendingRegs = s.registrations.filter((r) => r.status === "PENDING").length;
  const bookedSlots = s.slots.filter((x) => x.bookedAt).length;

  return (
    <div className="space-y-10">
      <div>
        <Link href="/portal/seminars" className="text-sm text-neutral-500 hover:text-neutral-900">← სემინარები</Link>
        <h1 className="mt-1 text-2xl font-semibold">{s.title}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
          <Link href={`/seminars/${s.slug}`} className="underline">საჯარო გვერდის ნახვა{s.isPublished ? "" : " (preview)"}</Link>
          <a href={`/portal/seminars/${s.id}/export`} className="underline">რეგისტრაციების ჩამოტვირთვა (CSV)</a>
        </div>
        {ok && <p className="mt-4 rounded border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">შენახულია.</p>}
        {error && <p className="mt-4 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">გადაამოწმეთ შევსებული ველები (დრო/დასრულება დაწყების შემდეგ უნდა იყოს).</p>}
      </div>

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
                    {KIND_LABELS[x.kind]} · {fmtDateTime(x.startsAt)} · {x._count.registrations} რეგისტრ.{x.capacity ? ` / ${x.capacity}` : ""}{x.coach ? ` · ${x.coach.name}` : ""}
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

      {/* Registrations — separate list per participant kind */}
      <section id="registrations" className="space-y-6">
        <h2 className="text-lg font-semibold">
          რეგისტრაციები ({s.registrations.length}){pendingRegs > 0 && <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{pendingRegs} განხილვაში</span>}
        </h2>
        {(["ATHLETE", "COACH", "JUDGE"] as const).map((role) => {
          const list = s.registrations.filter((r) => r.role === role);
          return (
            <div key={role} className="space-y-2">
              <h3 className="text-sm font-semibold text-neutral-700">{ROLE_LABELS[role]} <span className="font-normal text-neutral-500">({list.length})</span></h3>
              <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500">
                    <tr><th className="px-3 py-2">სახელი</th><th className="px-3 py-2">კლუბი</th><th className="px-3 py-2">ტელეფონი</th><th className="px-3 py-2">სესია</th><th className="px-3 py-2">სტატუსი</th></tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {list.length === 0 && <tr><td colSpan={5} className="px-3 py-4 text-neutral-500">ჯერ არავინ დარეგისტრირებულა.</td></tr>}
                    {list.map((r) => (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-medium">{r.fullName}</td>
                        <td className="px-3 py-2">{r.clubName ?? "—"}</td>
                        <td className="px-3 py-2 text-xs">{r.phone}</td>
                        <td className="px-3 py-2">{r.session.title}<div className="text-xs text-neutral-500">{fmtDateTime(r.session.startsAt)}</div></td>
                        <td className="px-3 py-2">
                          <form action={setRegistrationStatus} className="flex items-center gap-2">
                            <input type="hidden" name="id" value={r.id} />
                            <select name="status" defaultValue={r.status} className={`rounded border px-2 py-1 text-xs ${REG_STATUS_STYLE[r.status]}`}>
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
            </div>
          );
        })}
      </section>

      {/* Private-lesson slots */}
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

      <form action={deleteSeminar} className="border-t border-neutral-200 pt-6">
        <input type="hidden" name="id" value={s.id} />
        <button className="text-sm text-red-700 underline">სემინარის წაშლა (ყველა რეგისტრაციასთან ერთად)</button>
      </form>
    </div>
  );
}
