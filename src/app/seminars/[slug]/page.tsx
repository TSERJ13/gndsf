import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  KIND_LABELS,
  REG_STATUS_LABELS,
  REG_STATUS_STYLE,
  REQUEST_STATUS_LABELS,
  DISCIPLINE_GE,
  athleteName,
  currentUser,
  dayKey,
  fmtDateTime,
  fmtDay,
  fmtRange,
  fmtTime,
  isStaff,
  registrableAthletes,
} from "@/lib/seminars";
import { cancelRegistration, cancelRequest } from "./actions";
import Banner from "./Banner";
import RegistrationSection from "./RegistrationSection";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await db.seminar.findUnique({ where: { slug } });
  return { title: s?.title ?? "სემინარი" };
}

export default async function SeminarPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ cancelled?: string; ok?: string; error?: string }>;
}) {
  const { slug } = await params;
  const { cancelled, ok, error } = await searchParams;
  const user = await currentUser();
  const staff = isStaff(user);

  const seminar = await db.seminar.findUnique({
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

  // My registrations / requests
  let myRegs: Awaited<ReturnType<typeof loadMyRegs>> = [];
  let myReqs: Awaited<ReturnType<typeof loadMyReqs>> = [];
  if (user) {
    const scoped = user.role === "ATHLETE" || user.role === "CLUB_MANAGER";
    const mine = scoped ? (await registrableAthletes(user)).map((a) => a.id) : [];
    myRegs = await loadMyRegs(seminar.id, user.id, mine);
    myReqs = await loadMyReqs(seminar.id, user.id, mine);
  }

  const deadlinePassed = !!seminar.registrationDeadline && seminar.registrationDeadline.getTime() < Date.now();
  const regOpen = seminar.registrationOpen && !deadlinePassed;
  const indOpen = seminar.individualOpen && !deadlinePassed;

  // group sessions by day, plus scheduled individual lessons of the user
  const days = new Map<string, { date: Date; items: { key: string; start: Date; end: Date; title: string; sub: string; tag: string; mine?: boolean; cap?: string }[] }>();
  const push = (d: Date, item: { key: string; start: Date; end: Date; title: string; sub: string; tag: string; mine?: boolean; cap?: string }) => {
    const k = dayKey(d);
    if (!days.has(k)) days.set(k, { date: d, items: [] });
    days.get(k)!.items.push(item);
  };
  for (const s of seminar.sessions) {
    push(s.startsAt, {
      key: s.id,
      start: s.startsAt,
      end: s.endsAt,
      title: s.title,
      sub: [s.coach?.name, s.room, s.discipline ? DISCIPLINE_GE[s.discipline] : null].filter(Boolean).join(" · "),
      tag: KIND_LABELS[s.kind],
      mine: myRegs.some((r) => r.sessionId === s.id && r.status !== "CANCELLED"),
      cap: s.capacity ? `${taken.get(s.id) ?? 0}/${s.capacity}` : undefined,
    });
  }
  for (const r of myReqs) {
    if (r.status === "SCHEDULED" && r.scheduledStart && r.scheduledEnd) {
      push(r.scheduledStart, {
        key: r.id,
        start: r.scheduledStart,
        end: r.scheduledEnd,
        title: `ინდივიდუალური · ${r.coach.name}`,
        sub: athleteName(r.athlete),
        tag: "ინდივიდუალური მასტერკლასი",
        mine: true,
      });
    }
  }
  const dayList = [...days.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="mx-auto max-w-[1200px] px-4 md:px-6 pt-10 pb-24">
      {!seminar.isPublished && (
        <p className="mb-6 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          ეს გვერდი ჯერ არ არის გამოქვეყნებული — მხოლოდ ადმინისტრაციას ჩანს.{" "}
          <Link className="underline" href={`/portal/seminars/${seminar.id}`}>გახსნა ადმინში</Link>
        </p>
      )}

      <div className="text-sm font-semibold text-[#c49a5b]">{fmtRange(seminar.startDate, seminar.endDate)}</div>
      <h1 className="mt-1 text-3xl md:text-4xl font-light uppercase tracking-wide text-black">{seminar.title}</h1>
      {seminar.titleEn && <div className="mt-1 text-gray-500">{seminar.titleEn}</div>}
      <div className="mt-3 text-gray-700">
        {seminar.city}{seminar.venue ? ` · ${seminar.venue}` : ""}
      </div>
      <Banner seminar={seminar} />
      {seminar.description && <p className="mt-6 max-w-3xl whitespace-pre-line text-gray-700">{seminar.description}</p>}

      <div className="mt-8 flex flex-wrap gap-3">
        {regOpen ? (
          <a href="#register" className="bg-black px-6 py-3 text-sm font-semibold uppercase tracking-wider text-white hover:bg-[#c49a5b]">
            რეგისტრაცია
          </a>
        ) : (
          <span className="border border-gray-300 px-6 py-3 text-sm text-gray-500">რეგისტრაცია დახურულია</span>
        )}
        {indOpen && seminar.coaches.length > 0 && (
          <Link href={`/seminars/${slug}/individual`} className="border border-black px-6 py-3 text-sm font-semibold uppercase tracking-wider text-black hover:border-[#c49a5b] hover:text-[#c49a5b]">
            ინდივიდუალური მასტერკლასის მოთხოვნა
          </Link>
        )}
      </div>
      {seminar.registrationDeadline && (
        <p className="mt-3 text-sm text-gray-500">რეგისტრაციის ბოლო ვადა: {fmtDateTime(seminar.registrationDeadline)}</p>
      )}
      {seminar.contactPhone && (
        <p className="mt-1 text-sm text-gray-500">დამატებითი ინფორმაცია: {seminar.contactPhone}</p>
      )}

      {seminar.coaches.length > 0 && (
        <section className="mt-14">
          <h2 className="text-2xl font-light uppercase tracking-wide">ლექტორები</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {seminar.coaches.map((c) => (
              <li key={c.id} className="border border-gray-300 bg-white p-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {c.photoUrl && <img src={c.photoUrl} alt={c.name} className="mb-4 aspect-[4/3] w-full object-cover" />}
                <div className="text-lg font-semibold text-black">{c.name}</div>
                <div className="text-sm text-gray-500">{[c.nameEn, c.country].filter(Boolean).join(" · ")}</div>
                {c.discipline && <div className="mt-2 text-sm text-[#c49a5b]">{DISCIPLINE_GE[c.discipline]}</div>}
                {c.bio && <p className="mt-2 text-sm text-gray-700">{c.bio}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-14">
        <h2 className="text-2xl font-light uppercase tracking-wide">კალენდარი</h2>
        {dayList.length === 0 ? (
          <p className="mt-4 text-gray-500">გრაფიკი მალე დაემატება.</p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
            {dayList.map(([k, d]) => (
              <div key={k} className="border border-gray-300 bg-white">
                <div className="border-b border-gray-300 bg-black px-4 py-3 text-sm font-semibold uppercase tracking-wider text-white">
                  {fmtDay(d.date)}
                </div>
                <ul className="divide-y divide-gray-200">
                  {d.items.sort((a, b) => +a.start - +b.start).map((it) => (
                    <li key={it.key} className={`px-4 py-3 ${it.mine ? "bg-[#c49a5b]/10" : ""}`}>
                      <div className="text-sm font-semibold text-[#c49a5b]">{fmtTime(it.start)}–{fmtTime(it.end)}</div>
                      <div className="font-medium text-black">{it.title}</div>
                      <div className="text-xs text-gray-500">{it.tag}{it.sub ? ` · ${it.sub}` : ""}</div>
                      {it.cap && <div className="text-xs text-gray-400">ადგილები: {it.cap}</div>}
                      {it.mine && <div className="mt-1 text-xs font-semibold text-green-700">თქვენ ხართ დარეგისტრირებული</div>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-14 border-t border-gray-300 pt-10">
        <h2 className="text-2xl font-light uppercase tracking-wide">რეგისტრაცია</h2>
        {regOpen ? (
          <RegistrationSection seminar={seminar} slug={slug} user={user} ok={ok} error={error} />
        ) : (
          <p className="mt-3 text-gray-500">რეგისტრაცია დახურულია.</p>
        )}
      </section>

      {user && (myRegs.length > 0 || myReqs.length > 0) && (
        <section id="mine" className="mt-14">
          <h2 className="text-2xl font-light uppercase tracking-wide">ჩემი რეგისტრაციები</h2>
          {cancelled && <p className="mt-3 text-sm text-green-700">გაუქმდა.</p>}
          <ul className="mt-4 divide-y divide-gray-200 border border-gray-300 bg-white">
            {myRegs.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-medium text-black">{r.fullName}</div>
                  <div className="text-sm text-gray-500">{r.session.title} · {fmtDateTime(r.session.startsAt)}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded border px-2 py-0.5 text-xs ${REG_STATUS_STYLE[r.status]}`}>{REG_STATUS_LABELS[r.status]}</span>
                  {r.status !== "CANCELLED" && (
                    <form action={cancelRegistration}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="slug" value={slug} />
                      <button className="text-xs text-red-700 underline">გაუქმება</button>
                    </form>
                  )}
                </div>
              </li>
            ))}
            {myReqs.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-medium text-black">{athleteName(r.athlete)} · ინდივიდუალური, {r.coach.name}</div>
                  <div className="text-sm text-gray-500">
                    {r.status === "SCHEDULED" && r.scheduledStart
                      ? `დრო: ${fmtDateTime(r.scheduledStart)}`
                      : `მოთხოვნილია ${r.lessons} გაკვეთილი${r.preferredDay ? ` · სასურველი დღე: ${fmtDay(r.preferredDay)}` : ""}`}
                    {r.adminNote ? ` · ${r.adminNote}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded border px-2 py-0.5 text-xs ${REG_STATUS_STYLE[r.status]}`}>{REQUEST_STATUS_LABELS[r.status]}</span>
                  {(r.status === "PENDING" || r.status === "SCHEDULED") && (
                    <form action={cancelRequest}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="slug" value={slug} />
                      <button className="text-xs text-red-700 underline">გაუქმება</button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function loadMyRegs(seminarId: string, userId: string, athleteIds: string[]) {
  return db.seminarRegistration.findMany({
    where: {
      seminarId,
      OR: [{ registeredById: userId }, ...(athleteIds.length ? [{ athleteId: { in: athleteIds } }] : [])],
    },
    include: { session: true },
    orderBy: { session: { startsAt: "asc" } },
  });
}

function loadMyReqs(seminarId: string, userId: string, athleteIds: string[]) {
  return db.seminarIndividualRequest.findMany({
    where: {
      seminarId,
      OR: [{ requestedById: userId }, ...(athleteIds.length ? [{ athleteId: { in: athleteIds } }] : [])],
    },
    include: { coach: true, athlete: true },
    orderBy: { createdAt: "desc" },
  });
}
