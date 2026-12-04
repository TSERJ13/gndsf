import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  KIND_LABELS,
  athleteName,
  currentUser,
  fmtDateTime,
  fmtDay,
  isStaff,
  registrableAthletes,
  dayKey,
} from "@/lib/seminars";
import { registerAthletes, registerGuest } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "რეგისტრაცია · სემინარი" };

const MSG: Record<string, string> = {
  closed: "რეგისტრაცია დახურულია.",
  choose: "აირჩიეთ სულ მცირე ერთი სპორტსმენი და ერთი სესია.",
  forbidden: "ამ სპორტსმენის რეგისტრაციის უფლება არ გაქვთ.",
  guest: "შეავსეთ სახელი, ელფოსტა, ტელეფონი და აირჩიეთ სესია.",
};

const input = "mt-1 w-full border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-black";
const label = "text-xs uppercase tracking-wider text-gray-500";

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { slug } = await params;
  const { ok, error } = await searchParams;
  const user = await currentUser();
  const staff = isStaff(user);

  const seminar = await db.seminar.findUnique({
    where: { slug },
    include: { sessions: { include: { coach: true }, orderBy: { startsAt: "asc" } } },
  });
  if (!seminar || (!seminar.isPublished && !staff)) notFound();

  const athletes = user && user.role !== "REGIONAL_REP" ? await registrableAthletes(user) : [];
  const groupSessions = seminar.sessions.filter((s) => s.kind === "GROUP_MASTERCLASS");
  const judgeSessions = seminar.sessions.filter((s) => s.kind !== "GROUP_MASTERCLASS");

  const byDay = (list: typeof seminar.sessions) => {
    const m = new Map<string, typeof seminar.sessions>();
    for (const s of list) {
      const k = dayKey(s.startsAt);
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()];
  };

  const Sessions = ({ list }: { list: typeof seminar.sessions }) => (
    <div className="mt-2 space-y-4">
      {byDay(list).map(([k, items]) => (
        <div key={k}>
          <div className="text-sm font-semibold text-[#c49a5b]">{fmtDay(items[0].startsAt)}</div>
          <ul className="mt-1 divide-y divide-gray-200 border border-gray-300 bg-white">
            {items.map((s) => (
              <li key={s.id}>
                <label className="flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-gray-50">
                  <input type="checkbox" name="session" value={s.id} className="mt-1" />
                  <span className="text-sm">
                    <span className="font-medium text-black">{s.title}</span>
                    <span className="block text-xs text-gray-500">
                      {KIND_LABELS[s.kind]} · {fmtDateTime(s.startsAt)}
                      {s.coach ? ` · ${s.coach.name}` : ""}
                      {s.priceGel ? ` · ${s.priceGel} ₾` : ""}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <div className="mx-auto max-w-[900px] px-4 md:px-6 pt-10 pb-24">
      <Link href={`/seminars/${slug}`} className="text-sm text-gray-500 hover:text-black">← {seminar.title}</Link>
      <h1 className="mt-3 text-3xl font-light uppercase tracking-wide text-black">რეგისტრაცია</h1>

      {ok && (
        <p className="mt-4 border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-800">
          {ok === "guest" ? "განაცხადი მიღებულია. ფედერაცია დაგიკავშირდებათ." : "რეგისტრაცია შენახულია."}{" "}
          <Link href={`/seminars/${slug}#mine`} className="underline">ჩემი რეგისტრაციები</Link>
        </p>
      )}
      {error && MSG[error] && <p className="mt-4 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{MSG[error]}</p>}

      <section className="mt-8">
        <h2 className="text-xl font-semibold">სპორტსმენები — ჯგუფური მასტერკლასები</h2>
        {!user ? (
          <p className="mt-3 text-sm text-gray-700">
            სპორტსმენის რეგისტრაციისთვის შედით ანგარიშში (სპორტსმენი ან კლუბის მენეჯერი).{" "}
            <Link href="/login" className="font-semibold text-[#8B1E0F] underline">შესვლა</Link>
          </p>
        ) : athletes.length === 0 ? (
          <p className="mt-3 text-sm text-gray-700">თქვენს ანგარიშზე რეგისტრირებული სპორტსმენები ვერ მოიძებნა.</p>
        ) : groupSessions.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">ჯგუფური მასტერკლასების გრაფიკი მალე დაემატება.</p>
        ) : (
          <form action={registerAthletes} className="mt-3 space-y-5">
            <input type="hidden" name="slug" value={slug} />
            <div>
              <div className={label}>{athletes.length > 1 ? "აირჩიეთ სპორტსმენები" : "სპორტსმენი"}</div>
              <ul className="mt-1 max-h-72 divide-y divide-gray-200 overflow-auto border border-gray-300 bg-white">
                {athletes.map((a) => (
                  <li key={a.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-gray-50">
                      <input type="checkbox" name="athlete" value={a.id} defaultChecked={athletes.length === 1} />
                      <span className="text-sm">
                        {athleteName(a)}
                        <span className="text-xs text-gray-500"> · {a.gid}{a.clubMemberships[0] ? ` · ${a.clubMemberships[0].club.name}` : ""}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className={label}>სესიები</div>
              <Sessions list={groupSessions} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>საკონტაქტო ტელეფონი<input name="phone" className={input} /></label>
              <label className={label}>შენიშვნა<input name="note" className={input} /></label>
            </div>
            <button className="bg-black px-6 py-3 text-sm font-semibold uppercase tracking-wider text-white hover:bg-[#c49a5b]">
              დარეგისტრირება
            </button>
          </form>
        )}
      </section>

      <section id="judges" className="mt-14 border-t border-gray-300 pt-10">
        <h2 className="text-xl font-semibold">მსაჯთა სემინარი და საკვალიფიკაციო გამოცდა</h2>
        <p className="mt-1 text-sm text-gray-500">ანგარიშის გარეშეც შეგიძლიათ. განაცხადს ფედერაცია დაადასტურებს.</p>
        {judgeSessions.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">გრაფიკი მალე დაემატება.</p>
        ) : (
          <form action={registerGuest} className="mt-4 space-y-5">
            <input type="hidden" name="slug" value={slug} />
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>სახელი, გვარი *<input name="fullName" required className={input} /></label>
              <label className={label}>კლუბი / ორგანიზაცია<input name="clubName" className={input} /></label>
              <label className={label}>ელფოსტა *<input name="email" type="email" required className={input} /></label>
              <label className={label}>ტელეფონი *<input name="phone" required className={input} /></label>
            </div>
            <Sessions list={judgeSessions} />
            <button className="bg-black px-6 py-3 text-sm font-semibold uppercase tracking-wider text-white hover:bg-[#c49a5b]">
              განაცხადის გაგზავნა
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
