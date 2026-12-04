/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma, SeminarParticipantRole } from "@prisma/client";
import { db } from "@/lib/db";
import {
  DISCIPLINE_GE,
  KIND_LABELS,
  currentUser,
  dayKey,
  fmtDateTime,
  fmtDay,
  fmtDayShort,
  fmtRange,
  fmtTime,
  isStaff,
  toTbilisiInput,
} from "@/lib/seminars";
import { registerParticipant, requestIndividual } from "./actions";
import RegistrationTabs from "./RegistrationTabs";

export const dynamic = "force-dynamic";

type Sem = Prisma.SeminarGetPayload<{ include: { coaches: true; sessions: { include: { coach: true } } } }>;
type Sess = Sem["sessions"][number];

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await db.seminar.findUnique({ where: { slug } });
  return { title: s?.titleEn ?? s?.title ?? "სემინარი" };
}

const MSG: Record<string, string> = {
  closed: "რეგისტრაცია დახურულია.",
  fields: "შეავსეთ სახელი, გვარი, სტუდია და ტელეფონი.",
  choose: "აირჩიეთ სულ მცირე ერთი სესია.",
  day: "სასურველი დღე სემინარის თარიღებს გარეთაა.",
  exists: "ამ ლექტორთან თქვენი მოთხოვნა უკვე გაგზავნილია.",
};

const field =
  "mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-[#c49a5b]";
const lab = "block text-[11px] font-semibold uppercase tracking-wider text-white/60";
const submit =
  "rounded-lg bg-[#c49a5b] px-7 py-3 text-sm font-bold uppercase tracking-wider text-black hover:bg-[#d8b274] transition-colors";

function kindStyle(s: Sess) {
  if (s.kind === "JUDGES_SEMINAR") return { bar: "border-l-sky-400", chip: "bg-sky-400/15 text-sky-200" };
  if (s.kind === "QUALIFICATION_EXAM") return { bar: "border-l-emerald-400", chip: "bg-emerald-400/15 text-emerald-200" };
  if (s.discipline === "LATIN") return { bar: "border-l-rose-400", chip: "bg-rose-400/15 text-rose-200" };
  return { bar: "border-l-[#c49a5b]", chip: "bg-[#c49a5b]/20 text-[#e6c88f]" };
}

function groupByDay(list: Sess[]) {
  const m = new Map<string, Sess[]>();
  for (const s of list) m.set(dayKey(s.startsAt), [...(m.get(dayKey(s.startsAt)) ?? []), s]);
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function SessionPicker({ list, taken }: { list: Sess[]; taken: Map<string, number> }) {
  if (list.length === 0) return <p className="text-sm text-white/50">სესიები მალე დაემატება.</p>;
  return (
    <div className="space-y-4">
      {groupByDay(list).map(([k, items]) => (
        <div key={k}>
          <div className="text-xs font-bold uppercase tracking-wider text-[#c49a5b]">{fmtDay(items[0].startsAt)}</div>
          <ul className="mt-2 grid gap-2 md:grid-cols-2">
            {items.map((s) => {
              const full = s.capacity ? (taken.get(s.id) ?? 0) >= s.capacity : false;
              return (
                <li key={s.id}>
                  <label className="flex h-full cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-black/30 px-3 py-2.5 hover:border-[#c49a5b]/60 has-[:checked]:border-[#c49a5b] has-[:checked]:bg-[#c49a5b]/10">
                    <input type="checkbox" name="session" value={s.id} className="mt-1 h-4 w-4 accent-[#c49a5b]" />
                    <span className="text-sm">
                      <span className="font-semibold text-white">{fmtTime(s.startsAt)}–{fmtTime(s.endsAt)}</span>{" "}
                      <span className="text-white/90">{s.title}</span>
                      <span className="block text-xs text-white/50">
                        {s.coach?.name}{s.room ? ` · ${s.room}` : ""}{full ? " · ადგილები ამოიწურა (მომლოდინე სია)" : ""}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function PersonFields({ phoneLabel = "ტელეფონი *" }: { phoneLabel?: string }) {
  return (
    <>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={lab}>სახელი *<input name="firstName" required autoComplete="given-name" className={field} /></label>
        <label className={lab}>გვარი *<input name="lastName" required autoComplete="family-name" className={field} /></label>
        <label className={lab}>სტუდია / კლუბი *<input name="club" required className={field} /></label>
        <label className={lab}>{phoneLabel}<input name="phone" type="tel" required autoComplete="tel" className={field} /></label>
        <label className={`${lab} sm:col-span-2`}>ელფოსტა (არასავალდებულო)<input name="email" type="email" autoComplete="email" className={field} /></label>
      </div>
    </>
  );
}

function ParticipantForm({
  slug, role, sessions, taken, button,
}: { slug: string; role: SeminarParticipantRole; sessions: Sess[]; taken: Map<string, number>; button: string }) {
  return (
    <form action={registerParticipant} className="space-y-6">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="role" value={role} />
      <PersonFields />
      <div>
        <div className={`${lab} mb-3`}>აირჩიეთ სესიები *</div>
        <SessionPicker list={sessions} taken={taken} />
      </div>
      <button className={submit}>{button}</button>
    </form>
  );
}

export default async function SeminarPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ok?: string; error?: string; tab?: string }>;
}) {
  const { slug } = await params;
  const { ok, error, tab } = await searchParams;
  const staff = isStaff(await currentUser());

  const seminar: Sem | null = await db.seminar.findUnique({
    where: { slug },
    include: {
      coaches: { orderBy: { sortOrder: "asc" } },
      sessions: { include: { coach: true }, orderBy: { startsAt: "asc" } },
    },
  });
  if (!seminar || (!seminar.isPublished && !staff)) notFound();

  const counts = await db.seminarRegistration.groupBy({
    by: ["sessionId"],
    where: { seminarId: seminar.id, status: "CONFIRMED" },
    _count: true,
  });
  const taken = new Map(counts.map((c) => [c.sessionId, c._count]));

  const deadlinePassed = !!seminar.registrationDeadline && seminar.registrationDeadline.getTime() < Date.now();
  const regOpen = seminar.registrationOpen && !deadlinePassed;
  const indOpen = seminar.individualOpen && !deadlinePassed && seminar.coaches.length > 0;

  const group = seminar.sessions.filter((s) => s.kind === "GROUP_MASTERCLASS");
  const judgeAll = seminar.sessions.filter((s) => s.kind !== "GROUP_MASTERCLASS");
  const coachSessions = seminar.sessions.filter((s) => s.kind === "GROUP_MASTERCLASS" || s.kind === "JUDGES_SEMINAR");

  // day options for the individual request
  const days = new Set<string>();
  for (let t = +seminar.startDate; t <= +seminar.endDate; t += 864e5) days.add(toTbilisiInput(new Date(t), false));

  const tabs = [
    {
      id: "athlete", label: "ათლეტი", hint: "ჯგუფური მასტერკლასები",
      node: <ParticipantForm slug={slug} role="ATHLETE" sessions={group} taken={taken} button="ათლეტის რეგისტრაცია" />,
    },
    {
      id: "coach", label: "ტრენერი", hint: "მასტერკლასები და სემინარი",
      node: <ParticipantForm slug={slug} role="COACH" sessions={coachSessions} taken={taken} button="ტრენერის რეგისტრაცია" />,
    },
    {
      id: "judge", label: "მსაჯი", hint: "სემინარი და საკვალიფიკაციო გამოცდა",
      node: <ParticipantForm slug={slug} role="JUDGE" sessions={judgeAll} taken={taken} button="მსაჯის რეგისტრაცია" />,
    },
    ...(indOpen
      ? [{
          id: "individual", label: "ინდივიდუალური", hint: "პირადი გაკვეთილი ლექტორთან",
          node: (
            <form action={requestIndividual} className="space-y-6">
              <input type="hidden" name="slug" value={slug} />
              <PersonFields />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={lab}>ლექტორი *
                  <select name="coach" required defaultValue="" className={field}>
                    <option value="" disabled>აირჩიეთ…</option>
                    {seminar.coaches.map((c) => <option key={c.id} value={c.id}>{c.name}{c.country ? ` (${c.country})` : ""}</option>)}
                  </select>
                </label>
                <label className={lab}>მიმართულება
                  <select name="discipline" defaultValue="" className={field}>
                    <option value="">ლექტორის მიხედვით</option>
                    <option value="STANDARD">{DISCIPLINE_GE.STANDARD}</option>
                    <option value="LATIN">{DISCIPLINE_GE.LATIN}</option>
                  </select>
                </label>
                <label className={lab}>პარტნიორი (სახელი გვარი)<input name="partner" className={field} /></label>
                <label className={lab}>გაკვეთილების რაოდენობა
                  <select name="lessons" defaultValue="1" className={field}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
                </label>
                <label className={lab}>სასურველი დღე
                  <select name="day" defaultValue="" className={field}>
                    <option value="">ნებისმიერი</option>
                    {[...days].map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </label>
                <label className={lab}>სასურველი დრო
                  <select name="time" defaultValue="" className={field}>
                    <option value="">ნებისმიერი</option>
                    <option>დილა (10:00–13:00)</option>
                    <option>შუადღე (13:00–17:00)</option>
                    <option>საღამო (17:00–21:00)</option>
                  </select>
                </label>
              </div>
              <label className={`${lab} block`}>შენიშვნა<textarea name="note" rows={2} className={field} /></label>
              <p className="text-xs text-white/50">ფედერაცია დაგიკავშირდებათ და კონკრეტულ დროს დაგიდასტურებთ.</p>
              <button className={submit}>მოთხოვნის გაგზავნა</button>
            </form>
          ),
        }]
      : []),
  ];

  const dayList = groupByDay(seminar.sessions);

  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-6 pt-8 pb-24">
      {!seminar.isPublished && (
        <p className="mb-5 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          ეს გვერდი ჯერ არ არის გამოქვეყნებული — მხოლოდ ადმინისტრაციას ჩანს.{" "}
          <Link className="underline" href={`/portal/seminars/${seminar.id}`}>გახსნა ადმინში</Link>
        </p>
      )}

      <div className="overflow-hidden rounded-3xl bg-[#0a0a0a] text-white shadow-2xl">
        {/* Poster */}
        {seminar.coverUrl && (
          <img src={seminar.coverUrl} alt={seminar.titleEn ?? seminar.title} className="block w-full" />
        )}

        {/* Facts + CTA */}
        <div className="border-t border-[#c49a5b]/30 px-5 py-8 md:px-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="text-sm font-bold uppercase tracking-[0.2em] text-[#c49a5b]">{fmtRange(seminar.startDate, seminar.endDate)}</div>
              <h1 className="mt-2 text-2xl font-light tracking-wide md:text-4xl">{seminar.title}</h1>
              <div className="mt-2 text-white/60">{seminar.city}{seminar.venue ? ` · ${seminar.venue}` : ""}</div>
            </div>
            <div className="flex flex-wrap gap-3">
              {regOpen ? (
                <a href="#register" className={submit}>რეგისტრაცია</a>
              ) : (
                <span className="rounded-lg border border-white/20 px-6 py-3 text-sm text-white/60">რეგისტრაცია დახურულია</span>
              )}
              <a href="#calendar" className="rounded-lg border border-[#c49a5b] px-7 py-3 text-sm font-bold uppercase tracking-wider text-[#c49a5b] hover:bg-[#c49a5b]/10">კალენდარი</a>
            </div>
          </div>
          {seminar.description && <p className="mt-6 max-w-3xl whitespace-pre-line text-white/70">{seminar.description}</p>}
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-sm text-white/55">
            {seminar.registrationDeadline && <span>რეგისტრაციის ბოლო ვადა: {fmtDateTime(seminar.registrationDeadline)}</span>}
            {seminar.contactPhone && <span>დაგვიკავშირდით: {seminar.contactPhone}</span>}
          </div>
        </div>

        {/* Lecturers */}
        {seminar.coaches.length > 0 && (
          <div className="border-t border-white/10 px-5 py-10 md:px-10">
            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[#c49a5b]">ლექტორები</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {seminar.coaches.map((c) => (
                <li key={c.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                  {c.photoUrl ? (
                    <img src={c.photoUrl} alt={c.name} className="mb-4 aspect-square w-20 rounded-full object-cover ring-2 ring-[#c49a5b]" />
                  ) : (
                    <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[#c49a5b]/15 text-2xl font-semibold text-[#c49a5b] ring-2 ring-[#c49a5b]/60">
                      {(c.nameEn ?? c.name).split(" ").map((w) => w[0]).slice(0, 2).join("")}
                    </div>
                  )}
                  <div className="font-semibold">{c.name}</div>
                  <div className="text-sm text-white/55">{c.nameEn}</div>
                  <div className="mt-1 text-xs uppercase tracking-wider text-[#c49a5b]">{c.country}</div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Calendar */}
        <div id="calendar" className="scroll-mt-24 border-t border-white/10 px-5 py-10 md:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[#c49a5b]">კალენდარი</h2>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="rounded-full bg-[#c49a5b]/20 px-3 py-1 text-[#e6c88f]">Standard</span>
              <span className="rounded-full bg-rose-400/15 px-3 py-1 text-rose-200">Latin</span>
              <span className="rounded-full bg-sky-400/15 px-3 py-1 text-sky-200">მსაჯთა სემინარი</span>
              <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-emerald-200">გამოცდა</span>
            </div>
          </div>
          {dayList.length === 0 ? (
            <p className="mt-5 text-white/50">გრაფიკი მალე დაემატება.</p>
          ) : (
            <div className="mt-6 grid gap-5 lg:grid-cols-3">
              {dayList.map(([k, items]) => (
                <div key={k} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                  <div className="bg-[#c49a5b] px-5 py-3 text-black">
                    <div className="text-lg font-bold">{fmtDay(items[0].startsAt)}</div>
                    <div className="text-xs opacity-70">{fmtDayShort(items[0].startsAt)}</div>
                  </div>
                  <ul className="divide-y divide-white/10">
                    {items.map((s) => {
                      const st = kindStyle(s);
                      return (
                        <li key={s.id} className={`border-l-4 px-4 py-3 ${st.bar}`}>
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="text-base font-bold tabular-nums">{fmtTime(s.startsAt)}–{fmtTime(s.endsAt)}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide ${st.chip}`}>{KIND_LABELS[s.kind]}</span>
                          </div>
                          <div className="mt-0.5 text-sm text-white/90">{s.title}</div>
                          <div className="text-xs text-white/50">{[s.coach?.name, s.room].filter(Boolean).join(" · ")}</div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Registration */}
        <div id="register" className="scroll-mt-24 border-t border-white/10 px-5 py-10 md:px-10">
          <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[#c49a5b]">რეგისტრაცია</h2>
          <p className="mt-2 text-sm text-white/60">ანგარიშის გარეშე — მხოლოდ სახელი, გვარი და სტუდია.</p>
          {ok && (
            <p className="mt-4 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">
              {ok === "dup" ? "თქვენ ამ სესიებზე უკვე რეგისტრირებული ხართ." : ok === "ind" ? "მოთხოვნა გაიგზავნა. ფედერაცია დაგიკავშირდებათ." : "რეგისტრაცია მიღებულია. გმადლობთ!"}
            </p>
          )}
          {error && MSG[error] && <p className="mt-4 rounded-lg border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{MSG[error]}</p>}
          <div className="mt-6">
            {regOpen ? (
              <RegistrationTabs tabs={tabs} initial={tab} />
            ) : (
              <p className="text-white/60">რეგისტრაცია დახურულია.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
