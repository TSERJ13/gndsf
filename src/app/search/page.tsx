import Link from "next/link";
import { db } from "@/lib/db";
import { getLang, getT } from "@/lib/i18n/server";
import { cityEn, toLatin } from "@/lib/translit";
import { clubName } from "@/lib/clubName";
import { fmtDate } from "@/lib/labels";
import { Building2, FileText, GraduationCap, Newspaper, PlayCircle, Search, Trophy, User } from "lucide-react";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ძებნა") };
}

const PAGES: { ka: string; en: string; href: string; keys: string }[] = [
  { ka: "ჩაცმის წესები", en: "Dress regulations", href: "/documents/dress-code", keys: "kaba kostiumi dress code wdsf chacmis tesebi" },
  { ka: "WDSF სილაბუსი — დაშვებული ფიგურები", en: "WDSF Syllabus — allowed figures", href: "/documents/syllabus", keys: "syllabus silabusi figurebi figures juvenile iuvenali waltz tango samba rumba cha jive" },
  { ka: "წესები და რეგულაციები", en: "Rules and regulations", href: "/documents", keys: "docs rules regulations dokumentebi tesebi regulaciebi" },
  { ka: "რეიტინგი", en: "Rankings", href: "/rankings", keys: "reitingi ranking qulebi" },
  { ka: "კალენდარი", en: "Calendar", href: "/calendar", keys: "kalendari calendar" },
  { ka: "შეჯიბრებები და შედეგები", en: "Competitions and results", href: "/competitions", keys: "shedegebi results tournaments turnirebi" },
  { ka: "სემინარები", en: "Seminars", href: "/seminars", keys: "seminari seminars kongresi congress" },
  { ka: "ვიდეო არქივი", en: "Video archive", href: "/videos", keys: "video videos archive arqivi" },
  { ka: "კლუბები", en: "Clubs", href: "/clubs", keys: "klubebi clubs studio studia" },
  { ka: "სპორტსმენები", en: "Athletes", href: "/athletes", keys: "atletebi sportsmenebi athletes" },
  { ka: "წყვილები", en: "Couples", href: "/couples", keys: "tsyvilebi couples" },
  { ka: "კონტაქტი", en: "Contact", href: "/contact", keys: "kontaqti contact telefoni email" },
  { ka: "ლიცენზიის შემოწმება", en: "Licence check", href: "/verify", keys: "licenzia license verify gid" },
];

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const t = await getT();
  const en = (await getLang()) === "en";
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const words = q.split(/\s+/).filter((w) => w.length > 0);
  const norm = (x: string | null | undefined) => (x ?? "").toLowerCase();
  const has = (hay: (string | null | undefined)[]) => {
    const h = hay.flatMap((x) => [norm(x), norm(toLatin(x ?? ""))]).join(" | ");
    return words.every((w) => h.includes(norm(w)) || h.includes(norm(toLatin(w))));
  };
  const ci = (field: string, w: string) => ({ [field]: { contains: w, mode: "insensitive" as const } });

  const empty = { athletes: [], clubs: [], news: [], comps: [], seminars: [], videos: [] } as const;
  const res = words.length === 0 ? empty : await (async () => {
    const [athletes, clubs, news, comps, seminars, videos] = await Promise.all([
      // names are matched in JS too, so Latin letters find Georgian names
      db.athlete
        .findMany({ where: { isActive: true, status: "APPROVED" }, select: { id: true, firstName: true, lastName: true, firstNameEn: true, lastNameEn: true, gid: true } })
        .then((all) => all.filter((a) => has([a.firstName, a.lastName, a.firstNameEn, a.lastNameEn, a.gid])).slice(0, 30).map((a) => a.id))
        .then((ids) =>
          db.athlete.findMany({
            where: { id: { in: ids } },
            include: { clubMemberships: { where: { endDate: null }, include: { club: true } } },
            orderBy: { lastName: "asc" },
          }),
        ),
      db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      db.news.findMany({
        where: { publishedAt: { not: null }, AND: words.map((w) => ({ OR: ["title", "titleEn", "excerpt"].map((f) => ci(f, w)) })) },
        orderBy: { publishedAt: "desc" },
        take: 20,
      }),
      db.competition.findMany({
        where: { isPublished: true, AND: words.map((w) => ({ OR: ["name", "nameEn", "city", "venue"].map((f) => ci(f, w)) })) },
        orderBy: { startDate: "desc" },
        take: 20,
      }),
      db.seminar.findMany({
        where: { isPublished: true, AND: words.map((w) => ({ OR: ["title", "titleEn", "city", "venue"].map((f) => ci(f, w)) })) },
        orderBy: { startDate: "desc" },
        take: 20,
      }),
      db.video.findMany({
        where: { published: true, AND: words.map((w) => ({ OR: ["title", "titleEn"].map((f) => ci(f, w)) })) },
        orderBy: { eventDate: "desc" },
        take: 20,
      }),
    ]).catch((e) => {
      console.error("search failed", e);
      return [[], [], [], [], [], []] as const;
    });
    return { athletes, clubs: clubs.filter((c) => has([c.name, c.nameEn, c.city, cityEn(c.city ?? "")])), news, comps, seminars, videos };
  })();
  const pages = words.length ? PAGES.filter((p) => has([p.ka, p.en, p.keys])) : [];
  const total = res.athletes.length + res.clubs.length + res.news.length + res.comps.length + res.seminars.length + res.videos.length + pages.length;
  const pick = (ka: string, enText: string | null | undefined) => (en && enText ? enText : ka);

  const Section = ({ icon: I, title, n, children }: { icon: typeof User; title: string; n: number; children: React.ReactNode }) =>
    n === 0 ? null : (
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-[15px] font-bold text-neutral-900">
          <I size={18} className="text-[#8B1E0F]" />
          {title}
          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[12px] font-semibold text-neutral-500">{n}</span>
        </h2>
        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white">{children}</ul>
      </section>
    );
  const Row = ({ href, title, sub }: { href: string; title: string; sub?: string | null }) => (
    <li>
      <Link href={href} className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-neutral-50">
        <span className="min-w-0">
          <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{title}</span>
          {sub && <span className="block truncate text-[12.5px] text-neutral-500">{sub}</span>}
        </span>
        <span aria-hidden className="text-neutral-300">›</span>
      </Link>
    </li>
  );

  return (
    <div className="mx-auto max-w-[900px] px-4 pb-24 pt-10 md:px-6">
      <h1 className="text-3xl font-light uppercase tracking-wide text-black md:text-[40px]">{t("ძებნა")}</h1>
      <form action="/search" className="mt-6 flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input type="search" name="q" defaultValue={q} autoFocus={!q} placeholder={t("სპორტსმენი, კლუბი, ტურნირი, სიახლე...")} className="h-12 w-full rounded-full border border-gray-300 bg-white pl-11 pr-4 text-[15px] outline-none focus:border-[#B83A14]" />
        </div>
        <button type="submit" className="btn-red rounded-full px-6 text-[14px] font-bold text-white">{t("ძებნა")}</button>
      </form>

      {q && (
        <p className="mt-5 text-[14px] text-neutral-500">
          {total > 0 ? `${t("ნაპოვნია")}: ${total}` : t("ვერაფერი მოიძებნა. სცადეთ სხვა სიტყვა.")}
        </p>
      )}

      <div className="mt-6 space-y-8">
        <Section icon={User} title={t("სპორტსმენები")} n={res.athletes.length}>
          {res.athletes.map((a) => (
            <Row key={a.id} href={`/athletes/${a.id}`} title={en && a.firstNameEn && a.lastNameEn ? `${a.firstNameEn} ${a.lastNameEn}` : `${a.firstName} ${a.lastName}`} sub={[a.gid, clubName(a.clubMemberships[0]?.club)].filter(Boolean).join(" · ")} />
          ))}
        </Section>
        <Section icon={Building2} title={t("კლუბები")} n={res.clubs.length}>
          {res.clubs.map((c) => <Row key={c.id} href={`/clubs/${c.id}`} title={clubName(c)} sub={en ? cityEn(c.city ?? "") : c.city} />)}
        </Section>
        <Section icon={Trophy} title={t("შეჯიბრებები")} n={res.comps.length}>
          {res.comps.map((c) => <Row key={c.id} href={`/competitions/${c.id}`} title={pick(c.name, c.nameEn)} sub={`${fmtDate(c.startDate, en ? "en" : "ka")} · ${en ? cityEn(c.city) : c.city}`} />)}
        </Section>
        <Section icon={GraduationCap} title={t("სემინარები")} n={res.seminars.length}>
          {res.seminars.map((s) => <Row key={s.id} href={`/seminars/${s.slug}`} title={pick(s.title, s.titleEn)} sub={`${fmtDate(s.startDate, en ? "en" : "ka")} · ${en ? cityEn(s.city) : s.city}`} />)}
        </Section>
        <Section icon={Newspaper} title={t("სიახლეები")} n={res.news.length}>
          {res.news.map((n) => <Row key={n.id} href={`/news/${n.slug}`} title={pick(n.title, n.titleEn)} sub={n.publishedAt ? fmtDate(n.publishedAt, en ? "en" : "ka") : null} />)}
        </Section>
        <Section icon={PlayCircle} title={t("ვიდეო")} n={res.videos.length}>
          {res.videos.map((v) => <Row key={v.id} href={`/videos/${v.id}`} title={pick(v.title, v.titleEn)} sub={v.eventDate ? fmtDate(v.eventDate, en ? "en" : "ka") : null} />)}
        </Section>
        <Section icon={FileText} title={t("გვერდები")} n={pages.length}>
          {pages.map((p) => <Row key={p.href} href={p.href} title={en ? p.en : p.ka} />)}
        </Section>
        {!q && (
          <div className="flex flex-wrap gap-2">
            {PAGES.slice(0, 8).map((p) => (
              <Link key={p.href} href={p.href} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[13px] font-medium text-neutral-700 ring-1 ring-neutral-200 hover:ring-[#8B1E0F]/40">
                {en ? p.en : p.ka}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
