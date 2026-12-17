import PageTitle from "@/components/portal/PageTitle";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Clock, History, UserPen, X } from "lucide-react";
import { db } from "@/lib/db";
import { requireStaff, can } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { fmtDate } from "@/lib/labels";
import { approveEditRequest, rejectEditRequest } from "./actions";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";
import { AthletePhoto } from "@/components/Photo";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("მონაცემების ცვლილება") };
}

export default async function EditRequestsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const t = await getT();
  const user = await requireStaff();
  if (!can(user, "ATHLETE_EDIT_REVIEW")) redirect("/portal");
  const history = (await searchParams).tab === "history";

  const [pending, done] = await Promise.all([
    db.athleteEditRequest.findMany({
      where: { status: "PENDING" },
      include: { athlete: true, requestedBy: { include: { club: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.athleteEditRequest.findMany({
      where: { status: { not: "PENDING" } },
      include: { athlete: true, requestedBy: { include: { club: true } } },
      orderBy: { updatedAt: "desc" },
      take: 50,
    }),
  ]);

  type Req = (typeof pending)[number];
  const diff = (r: Req) => {
    const a = r.athlete;
    const rows: { label: string; from: string; to: string }[] = [];
    const add = (label: string, from: string | null | undefined, to: string | null | undefined) => {
      if ((to ?? "") !== "" && (from ?? "") !== (to ?? "")) rows.push({ label, from: from || "—", to: to || "—" });
    };
    add(t("სახელი"), a.firstName, r.firstName);
    add(t("გვარი"), a.lastName, r.lastName);
    add(t("სახელი (EN)"), a.firstNameEn, r.firstNameEn);
    add(t("გვარი (EN)"), a.lastNameEn, r.lastNameEn);
    if (r.birthDate && a.birthDate.toISOString().slice(0, 10) !== r.birthDate.toISOString().slice(0, 10))
      rows.push({ label: t("დაბადების თარიღი"), from: fmtDate(a.birthDate, t.lang), to: fmtDate(r.birthDate, t.lang) });
    return rows;
  };
  const who = (r: Req) => (
    <span className="text-[12px] text-neutral-500">
      {r.requestedBy.name} · {clubDisplay(r.requestedBy.club) || "—"} · <span className="tabular-nums">{fmtDate(r.createdAt, t.lang)}</span>
    </span>
  );
  const athleteHead = (r: Req) => (
    <Link href={`/portal/athletes/${r.athlete.id}`} className="flex min-w-0 items-center gap-3">
      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-neutral-100">
        <AthletePhoto athlete={r.athlete} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-bold text-neutral-900 hover:underline">{r.athlete.firstName} {r.athlete.lastName}</span>
        <span className="block font-mono text-[11.5px] text-neutral-400">{r.athlete.gid}</span>
      </span>
    </Link>
  );
  const chip = (on: boolean) =>
    `inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-[13.5px] font-semibold transition-colors ${on ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"}`;

  return (
    <div>
      <PageTitle icon={UserPen} count={pending.length} subtitle={t("სტუდიის მიერ მოთხოვნილი ცვლილებები სპორტსმენის მონაცემებში.")}>{t("მონაცემების ცვლილება")}</PageTitle>

      <nav className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
        <Link replace scroll={false} href="/portal/edit-requests" className={chip(!history)}>
          <Clock size={15} /> {t("განსახილველი")} <span className={!history ? "text-white/75" : "text-neutral-400"}>{pending.length}</span>
        </Link>
        <Link replace scroll={false} href="/portal/edit-requests?tab=history" className={chip(history)}>
          <History size={15} /> {t("ისტორია")}
        </Link>
      </nav>

      {!history && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {pending.map((r) => {
            const rows = diff(r);
            return (
              <article key={r.id} className="flex flex-col rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <div className="flex items-start justify-between gap-3 px-4 pt-4">
                  {athleteHead(r)}
                  <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11.5px] font-semibold text-amber-700">{t("ელოდება")}</span>
                </div>
                <div className="px-4 pt-1">{who(r)}</div>
                <div className="m-4 overflow-hidden rounded-xl border border-neutral-100">
                  {rows.length === 0 && <p className="px-3 py-3 text-[13px] text-neutral-500">{t("ცვლილება ვერ მოიძებნა — მონაცემები უკვე ემთხვევა.")}</p>}
                  {rows.map((d) => (
                    <div key={d.label} className="grid grid-cols-[110px_1fr] items-center gap-2 border-b border-neutral-100 px-3 py-2 last:border-0 sm:grid-cols-[130px_1fr]">
                      <span className="text-[11.5px] font-semibold uppercase tracking-wide text-neutral-400">{d.label}</span>
                      <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13.5px]">
                        <span className="text-neutral-400 line-through">{d.from}</span>
                        <ArrowRight size={13} className="shrink-0 text-neutral-300" />
                        <span className="font-semibold text-neutral-900">{d.to}</span>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-auto flex gap-2 border-t border-neutral-100 p-3">
                  <form action={rejectEditRequest} className="flex-1">
                    <input type="hidden" name="id" value={r.id} />
                    <button className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white text-[13.5px] font-semibold text-red-700 hover:bg-red-50">
                      <X size={16} /> {t("უარყოფა")}
                    </button>
                  </form>
                  <form action={approveEditRequest} className="flex-1">
                    <input type="hidden" name="id" value={r.id} />
                    <button className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-green-700 text-[13.5px] font-bold text-white hover:bg-green-800">
                      <Check size={16} /> {t("დადასტურება")}
                    </button>
                  </form>
                </div>
              </article>
            );
          })}
          {pending.length === 0 && (
            <div className="col-span-full flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 bg-white/60 px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-50 text-green-700"><CheckCircle2 size={24} /></span>
              <p className="mt-3 text-[15px] font-bold text-neutral-900">{t("ახალი მოთხოვნები არ არის.")}</p>
              <p className="mt-1 max-w-md text-[13px] text-neutral-500">{t("როცა სტუდია დამტკიცებული სპორტსმენის სახელს, გვარს ან დაბადების თარიღს შეცვლის, მოთხოვნა აქ გამოჩნდება.")}</p>
            </div>
          )}
        </div>
      )}

      {history && (
        <ul className="mt-4 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {done.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">{athleteHead(r)}</div>
              <span className="text-[13px] text-neutral-700">{r.firstName} {r.lastName}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${r.status === "APPROVED" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                {r.status === "APPROVED" ? t("დადასტურებული") : t("უარყოფილი")}
              </span>
              <span className="w-full sm:w-auto">{who(r)}</span>
            </li>
          ))}
          {done.length === 0 && <li className="px-4 py-10 text-center text-[14px] text-neutral-500">{t("ჯერ არაფერია.")}</li>}
        </ul>
      )}
    </div>
  );
}
