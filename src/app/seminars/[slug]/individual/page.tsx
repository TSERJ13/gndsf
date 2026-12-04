import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  DISCIPLINE_GE,
  athleteName,
  currentUser,
  isStaff,
  registrableAthletes,
  toTbilisiInput,
} from "@/lib/seminars";
import { requestIndividual } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "ინდივიდუალური მასტერკლასი" };

const MSG: Record<string, string> = {
  closed: "მოთხოვნების მიღება დახურულია.",
  fields: "აირჩიეთ ლექტორი და სპორტსმენი.",
  forbidden: "ამ სპორტსმენისთვის მოთხოვნის გაგზავნის უფლება არ გაქვთ.",
  day: "სასურველი დღე სემინარის თარიღებს გარეთაა.",
  exists: "ამ სპორტსმენს ამ ლექტორთან უკვე აქვს აქტიური მოთხოვნა.",
};

const input = "mt-1 w-full border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-black";
const label = "text-xs uppercase tracking-wider text-gray-500";

export default async function IndividualPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { slug } = await params;
  const { ok, error } = await searchParams;
  const user = await currentUser();
  const seminar = await db.seminar.findUnique({
    where: { slug },
    include: { coaches: { orderBy: { sortOrder: "asc" } } },
  });
  if (!seminar || (!seminar.isPublished && !isStaff(user))) notFound();

  const athletes = user && user.role !== "REGIONAL_REP" ? await registrableAthletes(user) : [];

  // day options between start and end
  const days: string[] = [];
  for (let t = +seminar.startDate; t <= +seminar.endDate + 864e5 - 1; t += 864e5) days.push(toTbilisiInput(new Date(t), false));
  const uniqDays = [...new Set(days)];

  return (
    <div className="mx-auto max-w-[760px] px-4 md:px-6 pt-10 pb-24">
      <Link href={`/seminars/${slug}`} className="text-sm text-gray-500 hover:text-black">← {seminar.title}</Link>
      <h1 className="mt-3 text-3xl font-light uppercase tracking-wide text-black">ინდივიდუალური მასტერკლასი</h1>
      <p className="mt-2 text-sm text-gray-600">
        გამოგვიგზავნეთ მოთხოვნა სასურველი ლექტორით და დროით. ფედერაცია დაგეგმავს კონკრეტულ დროს და ის გამოჩნდება
        სემინარის კალენდარში.
      </p>

      {ok && (
        <p className="mt-4 border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-800">
          მოთხოვნა გაიგზავნა. დროის დადასტურება გამოჩნდება გვერდზე{" "}
          <Link href={`/seminars/${slug}#mine`} className="underline">ჩემი რეგისტრაციები</Link>.
        </p>
      )}
      {error && MSG[error] && <p className="mt-4 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{MSG[error]}</p>}

      {!user ? (
        <p className="mt-8 text-sm text-gray-700">
          მოთხოვნისთვის შედით ანგარიშში.{" "}
          <Link href="/login" className="font-semibold text-[#8B1E0F] underline">შესვლა</Link>
        </p>
      ) : athletes.length === 0 ? (
        <p className="mt-8 text-sm text-gray-700">თქვენს ანგარიშზე რეგისტრირებული სპორტსმენები ვერ მოიძებნა.</p>
      ) : (
        <form action={requestIndividual} className="mt-8 space-y-5">
          <input type="hidden" name="slug" value={slug} />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>ლექტორი *
              <select name="coach" required className={input} defaultValue="">
                <option value="" disabled>აირჩიეთ…</option>
                {seminar.coaches.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}{c.country ? ` (${c.country})` : ""}</option>
                ))}
              </select>
            </label>
            <label className={label}>მიმართულება
              <select name="discipline" className={input} defaultValue="">
                <option value="">ლექტორის მიხედვით</option>
                <option value="STANDARD">{DISCIPLINE_GE.STANDARD}</option>
                <option value="LATIN">{DISCIPLINE_GE.LATIN}</option>
              </select>
            </label>
            <label className={label}>სპორტსმენი *
              <select name="athlete" required className={input} defaultValue={athletes.length === 1 ? athletes[0].id : ""}>
                {athletes.length > 1 && <option value="" disabled>აირჩიეთ…</option>}
                {athletes.map((a) => <option key={a.id} value={a.id}>{athleteName(a)} · {a.gid}</option>)}
              </select>
            </label>
            <label className={label}>პარტნიორი (წყვილის შემთხვევაში)
              <select name="partner" className={input} defaultValue="">
                <option value="">— სოლო / არ არის —</option>
                {athletes.map((a) => <option key={a.id} value={a.id}>{athleteName(a)} · {a.gid}</option>)}
              </select>
            </label>
            <label className={label}>გაკვეთილების რაოდენობა
              <select name="lessons" className={input} defaultValue="1">
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className={label}>სასურველი დღე
              <select name="day" className={input} defaultValue="">
                <option value="">ნებისმიერი</option>
                {uniqDays.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            <label className={label}>სასურველი დრო
              <select name="time" className={input} defaultValue="">
                <option value="">ნებისმიერი</option>
                <option>დილა (10:00–13:00)</option>
                <option>შუადღე (13:00–17:00)</option>
                <option>საღამო (17:00–21:00)</option>
              </select>
            </label>
            <label className={label}>საკონტაქტო ტელეფონი<input name="phone" className={input} /></label>
          </div>
          <label className={`${label} block`}>შენიშვნა (რა გსურთ დახვეწოთ, ცეკვები და ა.შ.)
            <textarea name="note" rows={3} className={input} />
          </label>
          <button className="bg-black px-6 py-3 text-sm font-semibold uppercase tracking-wider text-white hover:bg-[#c49a5b]">
            მოთხოვნის გაგზავნა
          </button>
        </form>
      )}
    </div>
  );
}
