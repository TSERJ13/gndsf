import Link from "next/link";
import { Archive, Building2, RotateCcw, Trash2, UserX } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import ConfirmButton from "@/components/portal/ConfirmButton";
import ListFilter from "@/components/portal/ListFilter";
import Select from "@/components/Select";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { clubName } from "@/lib/clubName";
import { fmtDate } from "@/lib/labels";
import { getT } from "@/lib/i18n/server";
import { purgeAthleteAction, restoreAthleteAction } from "./actions";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("არქივი · ადმინი") };
}

type Tab = "archived" | "nostudio" | "clubs";

export default async function ArchivePage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; ok?: string; error?: string }> }) {
  const t = await getT();
  const user = await requireCap("ATHLETE_MANAGE_ALL");
  const sp = await searchParams;
  const tab: Tab = sp.tab === "nostudio" || sp.tab === "clubs" ? sp.tab : "archived";
  const q = (sp.q ?? "").trim();
  const words = q.split(/\s+/).filter(Boolean);
  const search = words.length
    ? { AND: words.map((w) => ({ OR: [{ firstName: { contains: w, mode: "insensitive" as const } }, { lastName: { contains: w, mode: "insensitive" as const } }, { gid: { contains: w, mode: "insensitive" as const } }, { personalNumber: { contains: w } }] })) }
    : {};

  const lastClub = { clubMemberships: { orderBy: { startDate: "desc" as const }, take: 1, include: { club: { select: { id: true, name: true, nameEn: true, nameLang: true, isActive: true } } } } };
  const [archived, noStudio, offClubs, clubs] = await Promise.all([
    db.athlete.findMany({ where: { isActive: false, ...search }, include: lastClub, orderBy: [{ archivedAt: "desc" }, { lastName: "asc" }], take: 300 }),
    db.athlete.findMany({ where: { isActive: true, status: "APPROVED", clubMemberships: { none: { endDate: null } }, ...search }, include: lastClub, orderBy: { lastName: "asc" }, take: 300 }),
    db.club.findMany({ where: { isActive: false }, select: { id: true, name: true, nameEn: true, nameLang: true, city: true, logoUrl: true }, orderBy: { name: "asc" } }),
    db.club.findMany({ where: { isActive: true }, select: { id: true, name: true, nameEn: true, nameLang: true }, orderBy: { name: "asc" } }),
  ]);
  const list = tab === "archived" ? archived : noStudio;
  const isSuper = user.role === "SUPER_ADMIN";

  const tabs: { k: Tab; label: string; n: number; icon: typeof Archive }[] = [
    { k: "archived", label: t("დაარქივებული ათლეტები"), n: archived.length, icon: Archive },
    { k: "nostudio", label: t("სტუდიის გარეშე"), n: noStudio.length, icon: UserX },
    { k: "clubs", label: t("გათიშული სტუდიები"), n: offClubs.length, icon: Building2 },
  ];
  const msg = sp.ok === "restored" ? t("ათლეტი აღდგა.") : sp.ok === "purged" ? t("ათლეტი სამუდამოდ წაიშალა.") : null;
  const err = sp.error === "history" ? t("სამუდამოდ წაშლა შეუძლებელია: ათლეტს აქვს შეჯიბრებების ან რეგისტრაციების ისტორია. ის არქივში რჩება.") : sp.error === "role" ? t("სამუდამოდ წაშლა მხოლოდ მთავარ ადმინს შეუძლია.") : null;

  return (
    <div className="space-y-5">
      <PageTitle icon={Archive} subtitle={t("აქ ინახება ყველა, ვინც წაიშალა ან სტუდია დაკარგა — მონაცემები, ისტორია და შედეგები არ იკარგება. ნებისმიერ დროს აღდგება.")}>
        {t("არქივი")}
      </PageTitle>

      {msg && <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{msg}</p>}
      {err && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{err}</p>}

      <div className="flex flex-wrap gap-2">
        {tabs.map(({ k, label, n, icon: Icon }) => (
          <Link
            key={k}
            href={`/portal/archive?tab=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13.5px] font-semibold transition ${tab === k ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"}`}
          >
            <Icon size={15} /> {label}
            <span className={`tabular-nums ${tab === k ? "text-white/80" : "text-neutral-400"}`}>{n}</span>
          </Link>
        ))}
      </div>

      {tab === "clubs" ? (
        offClubs.length === 0 ? (
          <Empty text={t("გათიშული სტუდია არ არის.")} />
        ) : (
          <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            {offClubs.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-neutral-100 text-neutral-400">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c.logoUrl ? <img src={c.logoUrl} alt="" className="h-full w-full object-cover" /> : <Building2 size={18} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-semibold text-neutral-900">{clubName(c)}</div>
                  <div className="text-[12px] text-neutral-500">{c.city}</div>
                </div>
                <Link href={`/portal/clubs/${c.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] font-semibold text-neutral-700 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">
                  <RotateCcw size={14} /> {t("გახსნა და ჩართვა")}
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          <ListFilter placeholder={t("ძებნა: სახელი, გვარი, GID, პირადი ნომერი")} />
          {list.length === 0 ? (
            <Empty text={q ? t("ვერაფერი მოიძებნა.") : tab === "archived" ? t("არქივი ცარიელია.") : t("სტუდიის გარეშე ათლეტი არ არის.")} />
          ) : (
            <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
              {list.map((a) => {
                const last = a.clubMemberships[0]?.club;
                return (
                  <li key={a.id} className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
                    <Link href={`/portal/athletes/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-100 text-[13px] font-bold text-neutral-500">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {a.photoUrl ? <img src={a.photoUrl} alt="" className="h-full w-full object-cover" /> : `${a.firstName[0] ?? ""}${a.lastName[0] ?? ""}`}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[14.5px] font-semibold text-neutral-900">{a.firstName} {a.lastName}</span>
                        <span className="block truncate text-[12px] text-neutral-500">
                          {a.gid} · {fmtDate(a.birthDate, t.lang)}
                          {last ? ` · ${t("ბოლო სტუდია:")} ${clubName(last)}` : ""}
                          {a.archivedAt ? ` · ${t("არქივში:")} ${fmtDate(a.archivedAt, t.lang)}` : ""}
                        </span>
                      </span>
                    </Link>
                    <form action={restoreAthleteAction} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="tab" value={tab} />
                      <input type="hidden" name="q" value={q} />
                      <div className="w-52">
                        <Select name="clubId" defaultValue={last?.isActive ? last.id : ""} className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[13px]">
                          <option value="">{t("სტუდიის გარეშე")}</option>
                          {clubs.map((c) => <option key={c.id} value={c.id}>{clubName(c)}</option>)}
                        </Select>
                      </div>
                      <button className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B1E0F] px-3 py-2 text-[13px] font-bold text-white hover:bg-[#741909]">
                        <RotateCcw size={14} /> {tab === "archived" ? t("აღდგენა") : t("ჩასმა")}
                      </button>
                    </form>
                    {tab === "archived" && isSuper && (
                      <form action={purgeAthleteAction}>
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="tab" value={tab} />
                        <input type="hidden" name="q" value={q} />
                        <ConfirmButton message={t("ათლეტი სამუდამოდ წაიშლება და აღდგენა აღარ იქნება შესაძლებელი. თუ შეჯიბრებებზე ფიქსირდება, წაშლა არ მოხდება.")} title={t("სამუდამოდ წაშლა")} className="rounded-lg p-2 text-neutral-400 hover:bg-red-50 hover:text-red-600">
                          <Trash2 size={16} />
                        </ConfirmButton>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-dashed border-neutral-300 bg-white px-4 py-10 text-center text-sm text-neutral-400">{text}</p>;
}
