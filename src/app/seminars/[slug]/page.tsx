/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma, SeminarParticipantRole } from "@prisma/client";
import { db } from "@/lib/db";
import {
  EXAM_CATEGORIES,
  KIND_LABELS,
  currentUser,
  dayKey,
  fmtDateTime,
  fmtDay,
  fmtDayShort,
  fmtRange,
  fmtTime,
  isStaff,
} from "@/lib/seminars";
import { registerParticipant } from "./actions";
import SmsForm from "./SmsForm";
import RegistrationTabs from "./RegistrationTabs";
import { getT, getLang } from "@/lib/i18n/server";
import { fmtMoney, groupCurrencies } from "@/lib/currency";

export const dynamic = "force-dynamic";

type Sem = Prisma.SeminarGetPayload<{ include: { coaches: true; sessions: { include: { coach: true } } } }>;
type Sess = Sem["sessions"][number];

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await db.seminar.findUnique({ where: { slug } });
  const t = await getT();
  const en = (await getLang()) === "en";
  const title = (en ? s?.titleEn : null) ?? s?.title ?? t("სემინარი");
  if (!s || !s.isPublished) return { title };
  // Link previews (Messenger, WhatsApp, Facebook…) show the seminar's cover.
  const desc = ((en ? s.descriptionEn : null) ?? s.description ?? `${s.city} · GNDSF`).replace(/\s+/g, " ").slice(0, 200);
  const image = s.coverUrl ?? "/brand/logo.png";
  return {
    title,
    description: desc,
    alternates: { canonical: `/seminars/${slug}` },
    openGraph: {
      title,
      description: desc,
      type: "website",
      url: `/seminars/${slug}`,
      siteName: "GNDSF",
      locale: en ? "en_GB" : "ka_GE",
      images: [{ url: image, alt: title, ...(s.coverUrl ? { width: 1200, height: 630 } : {}) }],
    },
    twitter: { card: s.coverUrl ? "summary_large_image" : "summary", title, description: desc, images: [image] },
  };
}

const MSG: Record<string, string> = {
  closed: "რეგისტრაცია დახურულია.",
  email: "მიუთითეთ სწორი ელფოსტა — მასზე გამოგიგზავნით დადასტურებას და გრაფიკს.",
  fields: "შეავსეთ სახელი, გვარი და (მსაჯის გარდა) სტუდია.",
  sms: "SMS კოდი არასწორია ან ვადა გაუვიდა. დააჭირეთ რეგისტრაციას და სცადეთ თავიდან.",
  exam: "აირჩიეთ საგამოცდო კატეგორია (3, 2 ან 1).",
  choose: "აირჩიეთ სულ მცირე ერთი სესია.",
  day: "სასურველი დღე სემინარის თარიღებს გარეთაა.",
  repeat: "ამ სახელით რეგისტრაცია უკვე რამდენჯერმე განხორციელდა. თუ ცვლილება გჭირდებათ, დაგვიკავშირდით ტელეფონით.",
  exists: "ამ ლექტორთან თქვენი მოთხოვნა უკვე გაგზავნილია.",
};

const field =
  "mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-[#c49a5b]";
const lab = "block text-[11px] font-semibold uppercase tracking-wider text-white/60";
const WHATSAPP = [
  { wa: "995514466444", label: "+995 514 46 64 44" },
  { wa: "995593450097", label: "+995 593 45 00 97" },
];
const submit =
  "w-full sm:w-auto rounded-lg bg-[#c49a5b] px-7 py-3 text-sm font-bold uppercase tracking-wider text-black hover:bg-[#d8b274] transition-colors";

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

async function PersonFields({ club = true, partner = false }: { club?: boolean; partner?: boolean }) {
  const t = await getT();
  return (
    <>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={lab}>{t("სახელი *")}<input name="firstName" required autoComplete="given-name" className={field} /></label>
        <label className={lab}>{t("გვარი *")}<input name="lastName" required autoComplete="family-name" className={field} /></label>
        {partner && (
          <details className="group sm:col-span-2">
            <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-lg border border-[#c9a56a]/50 px-4 py-2.5 text-sm font-medium text-[#c9a56a] transition hover:bg-[#c9a56a]/10 [&::-webkit-details-marker]:hidden">
              <span className="text-lg leading-none group-open:hidden">+</span>
              <span className="hidden text-lg leading-none group-open:inline">−</span>
              {t("მეწყვილის დამატება")}
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={lab}>{t("მეწყვილის სახელი")}<input name="partnerFirstName" autoComplete="off" className={field} /></label>
              <label className={lab}>{t("მეწყვილის გვარი")}<input name="partnerLastName" autoComplete="off" className={field} /></label>
            </div>
          </details>
        )}
        {club && <label className={lab}>{t("სტუდია / კლუბი *")}<input name="club" required className={field} /></label>}
        <label className={lab}>{t("მობილური *")}{" "}<span className="normal-case text-white/40">{t("(დასადასტურებლად მოგივა SMS კოდი)")}</span><input name="phone" type="tel" required inputMode="tel" autoComplete="tel" placeholder="5XX XXX XXX" className={field} /></label>
        <label className={lab}>{t("ელფოსტა *")}{" "}<span className="normal-case text-white/40">{t("(დასტურისა და გრაფიკის მისაღებად)")}</span><input name="email" type="email" required inputMode="email" autoComplete="email" placeholder="name@example.com" className={field} /></label>
      </div>
    </>
  );
}

async function ParticipantForm({ slug, role, button}: { slug: string; role: SeminarParticipantRole; button: string }) {
  const t = await getT();
  return (
    <SmsForm action={registerParticipant} className="space-y-6" buttonLabel={button} buttonClass={submit}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="role" value={role} />
      <PersonFields club={role !== "JUDGE"} />
      {role === "JUDGE" && (
        <fieldset className="space-y-2">
          <legend className={lab}>{t("რომელ გამოცდას აბარებთ *")}</legend>
          <div className="grid grid-cols-3 gap-3 sm:max-w-lg">
            {EXAM_CATEGORIES.map((c) => (
              <label key={c} className="cursor-pointer">
                <input type="radio" name="examCategory" value={c} required className="peer sr-only" />
                <span className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-white/15 bg-black/40 px-2 py-3.5 text-white/80 transition peer-checked:border-[#c49a5b] peer-checked:bg-[#c49a5b] peer-checked:text-black peer-focus-visible:ring-2 peer-focus-visible:ring-[#c49a5b]/60 hover:border-[#c49a5b]/60">
                  <span className="text-2xl font-bold leading-none">{c}</span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider opacity-80">{t("კატეგორია")}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </SmsForm>
  );
}

export default async function SeminarPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ok?: string; error?: string; tab?: string }>;
}) {
  const t = await getT();
  const lang = await getLang();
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

  const deadlinePassed = !!seminar.registrationDeadline && seminar.registrationDeadline.getTime() < Date.now();
  const regOpen = seminar.registrationOpen && !deadlinePassed;
  const indOpen = seminar.individualOpen && !deadlinePassed;

  const indCur = groupCurrencies(seminar).individual;
  const indPrices = seminar.coaches
    .map((c) => ({ c, price: c.priceIndividual ?? seminar.priceIndividual }))
    .filter((x): x is { c: (typeof seminar.coaches)[number]; price: number } => x.price != null && x.price > 0);

  const gc = groupCurrencies(seminar);
  const money = (n: number | null | undefined, c: string) => (n != null && n > 0 ? fmtMoney(n, c) : null);
  const regPrices = [
    { label: t("ათლეტი"), v: money(seminar.priceAthlete, gc.reg) },
    { label: t("მწვრთნელი"), v: money(seminar.priceCoach, gc.reg) },
    { label: t("მსაჯი"), v: money(seminar.priceJudge, gc.reg) },
  ].filter((x): x is { label: string; v: string } => !!x.v);
  const examPrices = EXAM_CATEGORIES.map((c) => ({ c, v: money(c === 3 ? seminar.priceExam3 : c === 2 ? seminar.priceExam2 : seminar.priceExam1, gc.exam) }))
    .filter((x): x is { c: 3 | 2 | 1; v: string } => !!x.v);
  const hasPrices = regPrices.length > 0 || examPrices.length > 0 || indPrices.length > 0;

  const tabs = [
    {
      id: "athlete", label: t("ათლეტი"),
      node: <ParticipantForm slug={slug} role="ATHLETE" button={t("ათლეტის რეგისტრაცია")} />,
    },
    {
      id: "coach", label: t("მწვრთნელი"),
      node: <ParticipantForm slug={slug} role="COACH" button={t("მწვრთნელის რეგისტრაცია")} />,
    },
    {
      id: "referee", label: t("მსაჯი"),
      node: <ParticipantForm slug={slug} role="SEMINAR_JUDGE" button={t("მსაჯის რეგისტრაცია")} />,
    },
    {
      id: "judge", label: t("სამსაჯო გამოცდა"),
      node: <ParticipantForm slug={slug} role="JUDGE" button={t("გამოცდაზე რეგისტრაცია")} />,
    },
    ...(indOpen
      ? [{
          id: "individual", label: t("ინდივიდუალური"),
          node: (
            <div className="space-y-5">
              <p className="text-sm text-white/70">{t("ინდივიდუალური გაკვეთილისთვის მოგვწერეთ WhatsApp-ზე — მიუთითეთ სახელი, გვარი, მეწყვილე და სასურველი ლექტორი. დროს და ლექტორს ჩვენ დაგიდასტურებთ.")}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {WHATSAPP.map((n) => (
                  <a
                    key={n.wa}
                    href={`https://wa.me/${n.wa}?text=${encodeURIComponent(`გამარჯობა! მინდა ინდივიდუალური გაკვეთილი — ${seminar.title}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-4 rounded-2xl border border-emerald-400/40 bg-emerald-400/10 px-5 py-4 transition hover:bg-emerald-400/20"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white">
                      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.5A9.9 9.9 0 1 0 12.04 2Zm5.8 14.1c-.25.7-1.45 1.35-2 1.4-.5.05-1.15.07-1.85-.12a16.7 16.7 0 0 1-1.7-.63c-3-1.3-4.95-4.3-5.1-4.5-.15-.2-1.2-1.6-1.2-3s.75-2.1 1-2.4c.25-.3.55-.35.75-.35h.55c.18 0 .42-.07.65.5.25.6.85 2.1.92 2.25.08.15.12.33.02.52-.1.2-.15.32-.3.5-.15.17-.32.38-.45.5-.15.15-.3.3-.13.6.17.3.77 1.27 1.65 2.05 1.13 1 2.1 1.32 2.4 1.47.3.15.47.12.65-.07.17-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.7.8 2 .95.3.15.5.22.57.35.07.12.07.72-.18 1.42Z" /></svg>
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold uppercase tracking-widest text-emerald-200/80">WhatsApp</span>
                      <span className="block text-lg font-semibold tabular-nums text-white">{n.label}</span>
                    </span>
                    <span aria-hidden className="ml-auto text-emerald-200/70 transition group-hover:translate-x-0.5">→</span>
                  </a>
                ))}
              </div>
            </div>
          ),
        }]
      : []),
  ];

  const dayList = groupByDay(seminar.sessions);

  return (
    <div className="mx-auto max-w-[1200px] bg-[#0a0a0a] md:bg-transparent md:px-6 md:pt-8 md:pb-24">
      {!seminar.isPublished && (
        <p className="mx-4 mb-5 mt-4 rounded border border-amber-300 md:mx-0 md:mt-0 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {t("ეს გვერდი ჯერ არ არის გამოქვეყნებული — მხოლოდ ადმინისტრაციას ჩანს.")}{" "}
          <Link className="underline" href={`/portal/seminars/${seminar.id}`}>{t("გახსნა ადმინში")}</Link>
        </p>
      )}

      <div className="overflow-hidden bg-[#0a0a0a] text-white md:rounded-3xl md:shadow-2xl">
        {ok && !error && (
          <div id="done" className="scroll-mt-24 px-4 pt-5 md:px-10">
              <div role="status" className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 px-6 py-10 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300">
                  <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7" /></svg>
                </div>
                <h3 className="mt-5 text-xl font-bold text-emerald-100 md:text-2xl">
                  {ok === "dup" ? t("თქვენ უკვე რეგისტრირებული ხართ") : ok === "inddup" ? t("თქვენი მოთხოვნა უკვე გვაქვს") : ok === "ind" ? t("მოთხოვნა მიღებულია!") : t("რეგისტრაცია წარმატებით დასრულდა!")}
                </h3>
                <p className="mx-auto mt-3 max-w-md text-sm text-emerald-100/80">
                  {ok === "dup" ? t("დადასტურება და გრაფიკი ხელახლა გამოგიგზავნეთ ელფოსტაზე.") : ok === "inddup" || ok === "ind" ? t("ორგანიზატორი დაგიკავშირდებათ მითითებულ ტელეფონზე.") : t("დადასტურება გამოგეგზავნებათ მითითებულ ელფოსტაზე. გმადლობთ!")}
                </p>
                <a href={`/seminars/${slug}#register`} className="mt-6 inline-block rounded-lg border border-emerald-300/50 px-5 py-2.5 text-sm font-medium text-emerald-100 hover:bg-emerald-400/10">{t("კიდევ ერთი რეგისტრაცია")}</a>
              </div>
          </div>
        )}

        {/* Poster */}
        {seminar.coverUrl && (
          <img src={seminar.coverUrl} alt={seminar.titleEn ?? seminar.title} className="block w-full" />
        )}

        {/* Facts + CTA */}
        <div className="border-t border-[#c49a5b]/30 px-5 py-8 md:px-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="text-sm font-bold uppercase tracking-[0.2em] text-[#c49a5b]">{fmtRange(seminar.startDate, seminar.endDate, lang)}</div>
              <h1 className="mt-2 text-2xl font-light tracking-wide md:text-4xl">{(lang === "en" && seminar.titleEn) || seminar.title}</h1>
              <div className="mt-2 text-white/60">{t(seminar.city)}{seminar.venue ? ` · ${seminar.venue}` : ""}</div>
            </div>
            <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:flex-wrap">
              {regOpen ? (
                <a href="#register" className={`${submit} col-span-2 text-center sm:col-span-1`}>{t("რეგისტრაცია")}</a>
              ) : (
                <span className="rounded-lg border border-white/20 px-6 py-3 text-sm text-white/60">{t("რეგისტრაცია დახურულია")}</span>
              )}
              {hasPrices && <a href="#prices" className={`${dayList.length > 0 ? "" : "col-span-2"} rounded-lg border border-[#c49a5b] px-4 py-3 text-center sm:px-7 text-sm font-bold uppercase tracking-wider text-[#c49a5b] hover:bg-[#c49a5b]/10`}>{t("ფასები")}</a>}
              {dayList.length > 0 && <a href="#calendar" className={`${hasPrices ? "" : "col-span-2"} rounded-lg border border-[#c49a5b] px-4 py-3 text-center sm:px-7 text-sm font-bold uppercase tracking-wider text-[#c49a5b] hover:bg-[#c49a5b]/10`}>{t("კალენდარი")}</a>}
            </div>
          </div>
          {seminar.description && <p className="mt-6 max-w-3xl whitespace-pre-line text-white/70">{seminar.description}</p>}
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-1 text-sm text-white/55">
            {seminar.registrationDeadline && <span>{t("რეგისტრაციის ბოლო ვადა:")}{" "}{fmtDateTime(seminar.registrationDeadline)}</span>}
            {seminar.contactPhone && <span>{t("დაგვიკავშირდით:")}{" "}{seminar.contactPhone}</span>}
          </div>
        </div>

        {/* Prices */}
        {hasPrices && (
          <div id="prices" className="scroll-mt-24 border-t border-white/10 px-5 py-10 md:px-10">
            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[#c49a5b]">{t("ფასები")}</h2>
            {(regPrices.length > 0 || examPrices.length > 0) && (
              <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                {regPrices.map((p) => (
                  <div key={p.label} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-4">
                    <div className="text-[13px] font-semibold text-white/60">{p.label}</div>
                    <div className="mt-1 text-2xl font-bold tabular-nums text-[#e6c88f]">{p.v}</div>
                    <div className="text-[11px] text-white/40">{t("მონაწილეობა")}</div>
                  </div>
                ))}
                {examPrices.length > 0 && (
                  <div className={`rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-4 ${regPrices.length % 2 === 0 ? "col-span-2 md:col-span-1" : ""}`}>
                    <div className="text-[13px] font-semibold text-white/60">{t("სამსაჯო გამოცდა")}</div>
                    <div className="mt-1.5 space-y-1">
                      {examPrices.map((e) => (
                        <div key={e.c} className="flex items-baseline justify-between gap-2">
                          <span className="text-[13px] text-white/55">{e.c} {t("კატეგორია")}</span>
                          <span className="text-lg font-bold tabular-nums text-[#e6c88f]">{e.v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {indPrices.length > 0 && (
              <div className="mt-8">
                <h3 className="text-[15px] font-bold text-white">{t("ინდივიდუალური გაკვეთილი")}</h3>
                <p className="mt-0.5 text-[13px] text-white/50">{t("ფასი ერთ გაკვეთილზე, ლექტორის მიხედვით")}</p>
                <ul className="mt-4 grid gap-3 md:grid-cols-2">
                  {indPrices.map(({ c, price }) => (
                    <li key={c.id} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-3 pr-4">
                      {c.photoUrl ? (
                        <img src={c.photoUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                      ) : (
                        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl font-bold text-white/60">{c.name.slice(0, 1)}</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold leading-snug text-white">{(lang === "en" && c.nameEn) || c.name}</span>
                        {(c.country || c.discipline) && (
                          <span className="mt-0.5 block text-xs text-white/50">{[c.country ? t(c.country) : null, c.discipline === "LATIN" ? "Latin" : c.discipline === "STANDARD" ? "Standard" : null].filter(Boolean).join(" · ")}</span>
                        )}
                      </span>
                      <span className="shrink-0 text-2xl font-bold tabular-nums text-[#e6c88f]">{fmtMoney(price, indCur)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Registration */}
        <div id="register" className="scroll-mt-24 border-t border-white/10 px-5 py-10 md:px-10">
          <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[#c49a5b]">{t("რეგისტრაცია")}</h2>
          <p className="mt-2 text-sm text-white/60">{t("ანგარიშის გარეშე — აირჩიე, როგორ რეგისტრირდები.")}</p>
          {error && MSG[error] && <p className="mt-4 rounded-lg border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{t(MSG[error])}</p>}
          <div className="mt-6">
            {regOpen ? (
              <RegistrationTabs tabs={tabs} initial={tab} />
            ) : (
              <p className="text-white/60">{t("რეგისტრაცია დახურულია.")}</p>
            )}
          </div>
        </div>

        {/* Calendar */}
        <div id="calendar" className={`scroll-mt-24 border-t border-white/10 px-5 py-10 md:px-10 ${dayList.length === 0 ? "hidden" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[#c49a5b]">{t("კალენდარი")}</h2>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="rounded-full bg-[#c49a5b]/20 px-3 py-1 text-[#e6c88f]">Standard</span>
              <span className="rounded-full bg-rose-400/15 px-3 py-1 text-rose-200">Latin</span>
              <span className="rounded-full bg-sky-400/15 px-3 py-1 text-sky-200">{t("მსაჯთა სემინარი")}</span>
              <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-emerald-200">{t("გამოცდა")}</span>
            </div>
          </div>
          {dayList.length === 0 ? (
            <p className="mt-5 text-white/50">{t("გრაფიკი მალე დაემატება.")}</p>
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
                            <span className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide ${st.chip}`}>{t(KIND_LABELS[s.kind])}</span>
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

      </div>
    </div>
  );
}
