import Select from "@/components/Select";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireCompAccess } from "@/lib/compAccess";
import { collectedOf, currencySign, entryName, yearsLabel } from "@/lib/tournament";
import { Banknote, FileSpreadsheet, FileText, Hash, Trash2 } from "lucide-react";
import { addGuestEntry, addPayment, adminDeleteEntry, assignStartNumbers, deletePayment } from "./actions";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";
import BackLink from "@/components/portal/BackLink";

export const dynamic = "force-dynamic";

type Reg = Awaited<ReturnType<typeof load>>["regs"][number];

async function load(id: string) {
  const comp = await db.competition.findUnique({
    where: { id },
    include: { categories: { orderBy: [{ number: "asc" }, { createdAt: "asc" }] } },
  });
  const regs = await db.compRegistration.findMany({
    where: { competitionId: id },
    include: { athlete: true, partner: true, club: true, category: true },
    orderBy: [{ category: { number: "asc" } }, { createdAt: "asc" }],
  });
  const payments = await db.compPayment.findMany({ where: { competitionId: id }, orderBy: { paidAt: "asc" } });
  return { comp, regs, payments };
}

export default async function TournamentEntries({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ by?: string; ok?: string; error?: string }>;
}) {
  const t = await getT();
  const { id } = await params;
  const { access } = await requireCompAccess(id);
  const { by = "club", ok, error } = await searchParams;
  const { comp, regs, payments } = await load(id);
  if (!comp) notFound();
  const cur = currencySign(comp.currency);
  const year = comp.startDate.getUTCFullYear();
  const q = `?by=${by}`;
  const rep = `/portal/competitions/${comp.id}/report`;

  const total = regs.reduce((s, r) => s + (r.fee ?? 0), 0);
  const received = payments.reduce((s, p) => s + p.amount, 0);
  const payKey = (p: (typeof payments)[number]) => (p.clubId ? `c:${p.clubId}` : `g:${p.guestClub ?? ""}`);
  const fmtDay = (d: Date) => new Intl.DateTimeFormat((t.lang === "en" ? "en-GB" : "ka-GE"), { day: "numeric", month: "short", timeZone: "Asia/Tbilisi" }).format(d);

  const clubKey = (r: Reg) => (r.clubId ? `c:${r.clubId}` : `g:${r.guestClub ?? ""}`);
  const clubName = (r: Reg) => clubDisplay(r.club) ?? (r.guestClub ? `${r.guestClub} (${t("სტუმარი")})` : t("სტუმრები"));
  const clubs = [...new Map(regs.map((r) => [clubKey(r), r])).values()]
    .map((first) => {
      const list = regs.filter((r) => clubKey(r) === clubKey(first));
      return {
        key: clubKey(first),
        name: clubName(first),
        clubId: first.clubId,
        guestClub: first.guestClub,
        list,
        sum: list.reduce((s, r) => s + (r.fee ?? 0), 0),
        collected: list.reduce((s, r) => s + collectedOf(r), 0),
        pays: payments.filter((p) => payKey(p) === clubKey(first)),
      };
    })
    .map((c) => ({ ...c, received: c.pays.reduce((s, p) => s + p.amount, 0) }))
    .sort((a, b) => a.name.localeCompare(b.name, "ka"));

  const input = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const tab = (k: string, l: string) => (
    <Link replace scroll={false} href={`?by=${k}`} className={`flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium md:flex-none ${by === k ? "bg-white text-[#8B1E0F] shadow-sm" : "text-neutral-600"}`}>{l}</Link>
  );

  const Row = ({ r, showClub, showCat }: { r: Reg; showClub?: boolean; showCat?: boolean }) => (
    <div id={`r-${r.id}`} className="flex items-start gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-neutral-900">{r.startNumber ? <span className="mr-1.5 rounded bg-neutral-900 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">{r.startNumber}</span> : null}{entryName(r)}{r.guestBirthYear ? <span className="font-normal text-neutral-400"> · {r.guestBirthYear}</span> : null}</div>
        <div className="text-xs text-neutral-500">
          {showCat && <><span className="text-neutral-400">{r.category.number}.</span> {r.category.name}</>}
          {showCat && showClub && " · "}
          {showClub && clubName(r)}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-sm tabular-nums text-neutral-700">{r.fee != null ? `${r.fee}${cur}` : "—"}</span>
        <span title={t("კლუბს მოუტანა")} className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${collectedOf(r) >= (r.fee ?? 0) ? "bg-green-100 text-green-800" : collectedOf(r) > 0 ? "bg-amber-100 text-amber-800" : "bg-neutral-100 text-neutral-400"}`}>{collectedOf(r) >= (r.fee ?? 0) ? t("კლუბს ✓") : collectedOf(r) > 0 ? t("კლუბს ½") : t("კლუბს —")}</span>
        <form action={adminDeleteEntry}>
          <input type="hidden" name="regId" value={r.id} />
          <input type="hidden" name="q" value={q} />
          <button aria-label={t("წაშლა")} className="px-1 text-neutral-300 hover:text-red-700">✕</button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <BackLink href={access === "manage" ? `/portal/competitions/${comp.id}` : "/portal/tournaments"} label={access === "manage" ? "შეჯიბრება" : "ტურნირები"} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[24px] font-bold leading-tight text-neutral-900">{t("რეგისტრაციები")}</h1>
          <Link href={`/portal/competitions/${comp.id}/results`} className="rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">{t("შედეგები →")}</Link>
        </div>
        <p className="mt-1 text-sm text-neutral-500">{comp.name}</p>
      </div>

      {ok && <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{ok === "guest" ? t("სტუმარი დაემატა.") : ok === "numbers" ? t("სასტარტო ნომრები მიენიჭა.") : ok === "pay" ? t("გადახდა ჩაიწერა.") : t("შენახულია.")}</p>}
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error === "amount" ? t("ჩაწერეთ თანხა.") : t("აირჩიეთ კატეგორია და ჩაწერეთ სახელი.")}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          [t("რეგისტრაცია"), regs.length],
          [t("ჯამი"), `${total}${cur}`],
          [t("მიღებული კლუბებისგან"), `${received}${cur}`],
          [t("დარჩენილი"), `${total - received}${cur}`],
        ].map(([l, v], i) => (
          <div key={String(l)} className={`rounded-xl border p-4 ${i === 0 ? "border-[#7a1620] bg-[#7a1620] text-white" : "border-neutral-200 bg-white"}`}>
            <div className="text-2xl font-bold tabular-nums">{v}</div>
            <div className={`mt-1 text-xs ${i === 0 ? "text-white/80" : "text-neutral-500"}`}>{l}</div>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-neutral-900">{t("ანგარიშები")}</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          {[
            ["startlist", t("სასტარტო სია")],
            ["clubs", t("კლუბების ანგარიში")],
            ["summary", t("შემაჯამებელი")],
          ].map(([k, l]) => (
            <a key={k} href={`${rep}?type=${k}&inline=1`} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2.5 text-sm font-medium text-neutral-800 hover:border-[#8B1E0F]/40 hover:bg-neutral-50">
              <FileText size={18} className="shrink-0 text-[#8B1E0F]" />{l}
            </a>
          ))}
          <a href={`${rep}?format=xlsx`} className="flex items-center gap-2 rounded-xl bg-green-700 px-3 py-2.5 text-sm font-medium text-white hover:bg-green-800">
            <FileSpreadsheet size={18} className="shrink-0" />{t("Excel (ყველაფერი)")}
          </a>
        </div>
        <form action={assignStartNumbers} className="mt-3 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3">
          <input type="hidden" name="competitionId" value={comp.id} />
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"><Hash size={14} />{t("სასტარტო ნომრების მინიჭება")}</button>
          <span className="text-[11px] text-neutral-400">{t("ერთი ნომერი თითო მონაწილეს მთელ ტურნირზე (კლუბით, მერე სახელით). ხელახლა დაჭერა თავიდან დანომრავს.")}</span>
        </form>
      </section>

      <nav className="flex gap-1 rounded-xl bg-neutral-200/70 p-1 md:inline-flex">
        {tab("club", t("კლუბებით"))}
        {tab("cat", t("კატეგორიებით"))}
      </nav>

      {regs.length === 0 && <p className="rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">{t("ჯერ რეგისტრაცია არ არის.")}</p>}

      {by === "cat" ? (
        <div className="space-y-3">
          {comp.categories.map((c) => {
            const list = regs.filter((r) => r.categoryId === c.id);
            return (
              <details key={c.id} className="group overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm" open={list.length > 0 && list.length <= 8}>
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
                  <span className="w-7 shrink-0 text-right text-sm font-semibold tabular-nums text-neutral-400">{c.number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-neutral-900">{c.name}</span>
                    <span className="block text-xs text-neutral-500">{yearsLabel(c.minAge, c.maxAge, year)}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${list.length ? "bg-[#7a1620]/10 text-[#7a1620]" : "bg-neutral-100 text-neutral-400"}`}>{list.length}</span>
                </summary>
                {list.length > 0 && <div className="divide-y divide-neutral-100 border-t border-neutral-100">{list.map((r) => <Row key={r.id} r={r} showClub />)}</div>}
              </details>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {clubs.map((c) => (
            <section key={c.key} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 bg-neutral-50 px-4 py-3">
                <div className="min-w-0">
                  <div className="font-semibold text-neutral-900">{c.name}</div>
                  <div className="text-xs text-neutral-500">{c.list.length} {t("რეგისტრაცია")}</div>
                </div>
                <div className="flex items-center gap-2">
                {c.clubId && (
                  <a href={`${rep}?type=clubs&club=${c.clubId}&inline=1`} target="_blank" rel="noopener" aria-label={t("კლუბის PDF")} className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-[#8B1E0F] hover:bg-white"><FileText size={16} /></a>
                )}
                </div>
              </div>
              <div className="grid grid-cols-4 divide-x divide-neutral-100 border-b border-neutral-100 text-center">
                {[
                  [t("ჯამი"), c.sum, "text-neutral-900"],
                  [t("კლუბმა შეაგროვა"), c.collected, "text-neutral-700"],
                  [t("მიღებული"), c.received, "text-green-700"],
                  [t("დარჩა"), c.sum - c.received, c.sum - c.received > 0 ? "text-red-700" : "text-neutral-400"],
                ].map(([l, v, cls]) => (
                  <div key={String(l)} className="px-1 py-2.5">
                    <div className={`text-[15px] font-bold tabular-nums ${cls}`}>{v}{cur}</div>
                    <div className="text-[10.5px] leading-tight text-neutral-500">{l}</div>
                  </div>
                ))}
              </div>
              <details className="group border-b border-neutral-100 bg-green-50/40">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-semibold text-green-800">
                  <Banknote size={17} />{t("თანხის მიღება")}{c.pays.length ? <span className="text-xs font-normal text-neutral-500">· {c.pays.length} {t("გადახდა")}</span> : null}
                </summary>
                <div className="px-4 pb-3">
                  {c.pays.map((p) => (
                    <div key={p.id} className="flex items-center gap-2 border-b border-green-100 py-1.5 text-sm last:border-0">
                      <span className="w-14 shrink-0 text-xs text-neutral-500">{fmtDay(p.paidAt)}</span>
                      <span className="flex-1 text-neutral-700">{p.method === "TRANSFER" ? t("გადარიცხვა") : t("ნაღდი")}{p.note ? ` · ${p.note}` : ""}</span>
                      <b className="tabular-nums">{p.amount}{cur}</b>
                      <form action={deletePayment}>
                        <input type="hidden" name="payId" value={p.id} />
                        <button aria-label={t("წაშლა")} className="flex h-7 w-7 items-center justify-center rounded text-neutral-300 hover:text-red-700"><Trash2 size={14} /></button>
                      </form>
                    </div>
                  ))}
                  <form action={addPayment} className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-[110px_140px_1fr_auto]">
                    <input type="hidden" name="competitionId" value={comp.id} />
                    <input type="hidden" name="clubId" value={c.clubId ?? ""} />
                    <input type="hidden" name="guestClub" value={c.guestClub ?? ""} />
                    <input name="amount" type="number" min={1} required placeholder={`${t("თანხა")} (${cur})`} defaultValue={c.sum - c.received > 0 ? c.sum - c.received : undefined} className={input} />
                    <Select name="method" className={input} defaultValue="CASH">
                      <option value="CASH">{t("ნაღდი")}</option>
                      <option value="TRANSFER">{t("გადარიცხვა")}</option>
                    </Select>
                    <input name="note" placeholder={t("შენიშვნა")} className={`${input} col-span-2 md:col-span-1`} />
                    <button className="col-span-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white md:col-span-1">{t("ჩაწერა")}</button>
                  </form>
                </div>
              </details>
              <div className="divide-y divide-neutral-100">{c.list.map((r) => <Row key={r.id} r={r} showCat />)}</div>
            </section>
          ))}
        </div>
      )}

      <details className="rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <summary className="cursor-pointer list-none p-4 font-semibold text-neutral-900 md:p-5">{t("+ სტუმრის დამატება (უცხოელი / არაწევრი სტუდია)")}</summary>
        <form action={addGuestEntry} className="grid gap-3 border-t border-neutral-100 p-4 md:grid-cols-2 md:p-5">
          <input type="hidden" name="competitionId" value={comp.id} />
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-neutral-500">{t("კატეგორია *")}</label>
            <Select name="categoryId" required className={`${input} mt-1`} defaultValue="">
              <option value="">—</option>
              {comp.categories.map((c) => <option key={c.id} value={c.id}>{c.number}. {c.name} ({yearsLabel(c.minAge, c.maxAge, year)})</option>)}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500">{t("სახელი გვარი * (წყვილისთვის ორივე)")}</label>
            <input name="guestName" required className={`${input} mt-1`} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500">{t("სტუდია / ქვეყანა")}</label>
            <input name="guestClub" className={`${input} mt-1`} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500">{t("დაბადების წელი")}</label>
            <input name="guestBirthYear" type="number" className={`${input} mt-1`} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500">{t("ფასი (ცარიელი = კატეგორიის ფასი)")}</label>
            <input name="fee" type="number" min={0} className={`${input} mt-1`} />
          </div>
          <button className="rounded-xl bg-[#8B1E0F] px-4 py-2.5 text-sm font-semibold text-white md:col-span-2 md:w-fit">{t("დამატება")}</button>
        </form>
      </details>
    </div>
  );
}
