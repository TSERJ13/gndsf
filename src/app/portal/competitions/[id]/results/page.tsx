import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireCompAccess } from "@/lib/compAccess";
import { entryName, yearsLabel } from "@/lib/tournament";
import { recalcRating, saveCategoryResults, togglePublished, toggleRated } from "./actions";
import BulkImport from "./BulkImport";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";
import BackLink from "@/components/portal/BackLink";

export const dynamic = "force-dynamic";

const placeText = (p: number | null, to: number | null) => (p == null ? "" : to ? `${p}-${to}` : String(p));

export default async function TournamentResultsAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cat?: string; ok?: string; error?: string; m?: string; n?: string }>;
}) {
  const t = await getT();
  const { id } = await params;
  const { access } = await requireCompAccess(id);
  const { cat: catId, ok, error, m, n } = await searchParams;

  const comp = await db.competition.findUnique({
    where: { id },
    include: {
      categories: {
        orderBy: [{ number: "asc" }, { createdAt: "asc" }],
        include: { _count: { select: { registrations: true } }, registrations: { where: { place: { not: null } }, select: { id: true } } },
      },
    },
  });
  if (!comp) notFound();
  const year = comp.startDate.getUTCFullYear();
  const withEntries = comp.categories.filter((c) => c._count.registrations > 0);
  const cat = comp.categories.find((c) => c.id === catId);
  const regs = cat
    ? await db.compRegistration.findMany({
        where: { categoryId: cat.id },
        include: { athlete: true, partner: true, club: true },
        orderBy: [{ place: { sort: "asc", nulls: "last" } }, { startNumber: "asc" }, { createdAt: "asc" }],
      })
    : [];
  const input = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";

  return (
    <div className="space-y-6">
      <div>
        <BackLink href={access === "manage" ? `/portal/competitions/${comp.id}` : "/portal/tournaments"} label={access === "manage" ? "შეჯიბრება" : "ტურნირები"} />
        <h1 className="mt-2 text-[24px] font-bold leading-tight text-neutral-900">{t("შედეგები")}</h1>
        <p className="mt-1 text-sm text-neutral-500">{comp.name} {t("· საჯარო გვერდზე ჩანს მხოლოდ გამოქვეყნებული კატეგორიები")}</p>
      </div>

      {ok && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {ok === "import" ? `TopTurnier: ${m} / ${n} ${t("მონაწილე დაემთხვა")}.${Number(m) < Number(n) ? t(" დანარჩენს ადგილი ხელით მიუთითეთ.") : ""}` : ok === "pub" ? t("შენახულია.") : t("ადგილები შენახულია.")}
        </p>
      )}
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{t("ჩასმულ ტექსტში შედეგები ვერ მოიძებნა — ჩასვით TopTurnier-ის გვერდის „Competition Listing“ ან „Result of the Final“ ნაწილი.")}</p>}

      <BulkImport compId={comp.id} />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <h2 className="text-[13px] font-bold text-neutral-500">{t("კატეგორიების მიხედვით — ნახვა და ხელით შესწორება")}</h2>
        <form action={recalcRating}>
          <input type="hidden" name="compId" value={comp.id} />
          <button className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-[12.5px] font-semibold text-neutral-700 hover:border-[#8B1E0F]/50">{t("რეიტინგის გადათვლა")}</button>
        </form>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <nav className="space-y-1.5">
          {withEntries.length === 0 && <p className="rounded-xl border border-dashed border-neutral-300 p-4 text-sm text-neutral-500">{t("ჯერ რეგისტრაცია არ არის.")}</p>}
          {withEntries.map((c) => {
            const done = c.registrations.length;
            const on = c.id === catId;
            return (
              <Link
                key={c.id}
                href={`?cat=${c.id}`}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm ${on ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-200 bg-white hover:border-[#8B1E0F]/40"}`}
              >
                <span className={`w-6 shrink-0 text-right tabular-nums ${on ? "text-white/70" : "text-neutral-400"}`}>{c.number}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                {!c.rated && <span title={t("რეიტინგში არ ითვლება")} className={`shrink-0 text-[10.5px] font-semibold ${on ? "text-white/70" : "text-neutral-400"}`}>{t("რეიტ. გარეშე")}</span>}
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${c.resultsPublished ? (on ? "bg-white/20" : "bg-green-100 text-green-800") : on ? "bg-white/15" : "bg-neutral-100 text-neutral-500"}`}>
                  {c.resultsPublished ? t("გამოქვ.") : `${done}/${c._count.registrations}`}
                </span>
              </Link>
            );
          })}
        </nav>

        <div>
          {!cat ? (
            <p className="rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">{t("აირჩიეთ კატეგორია მარცხნივ.")}</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
                <div className="min-w-0">
                  <div className="text-lg font-bold text-neutral-900">{cat.number}. {cat.name}</div>
                  <div className="text-xs text-neutral-500">{cat.group} · {yearsLabel(cat.minAge, cat.maxAge, year)}{cat.dances ? ` · ${cat.dances}` : ""}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                <form action={toggleRated}>
                  <input type="hidden" name="catId" value={cat.id} />
                  <button className={`rounded-xl px-4 py-2 text-sm font-semibold ${cat.rated ? "bg-green-50 text-green-800 ring-1 ring-green-200" : "bg-neutral-100 text-neutral-600 ring-1 ring-neutral-200"}`} title={t("დააჭირეთ შესაცვლელად")}>
                    {cat.rated ? t("რეიტინგში ითვლება") : t("რეიტინგში არ ითვლება")}
                  </button>
                </form>
                <form action={togglePublished}>
                  <input type="hidden" name="catId" value={cat.id} />
                  <button className={`rounded-xl px-4 py-2 text-sm font-semibold ${cat.resultsPublished ? "border border-neutral-300 text-neutral-700" : "bg-[#8B1E0F] text-white"}`}>
                    {cat.resultsPublished ? t("გამოქვეყნების გაუქმება") : t("შედეგების გამოქვეყნება")}
                  </button>
                </form>
                </div>
              </div>


              <form action={saveCategoryResults} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <input type="hidden" name="catId" value={cat.id} />
                <div className="divide-y divide-neutral-100">
                  {regs.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                      <input
                        name={`place_${r.id}`}
                        defaultValue={placeText(r.place, r.placeTo)}
                        inputMode="numeric"
                        placeholder="—"
                        aria-label={t("ადგილი")}
                        className="w-16 shrink-0 rounded-lg border border-neutral-300 px-2 py-1.5 text-center text-sm font-bold tabular-nums outline-none focus:border-[#8B1E0F]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-neutral-900">
                          {r.startNumber ? <span className="mr-1.5 rounded bg-neutral-900 px-1.5 py-0.5 text-[11px] font-bold text-white">{r.startNumber}</span> : null}
                          {entryName(r)}
                        </div>
                        <div className="text-xs text-neutral-500">{clubDisplay(r.club) ?? r.guestClub ?? t("სტუმარი")}{r.round ? ` · ${r.round}` : ""}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-neutral-100 bg-neutral-50 px-4 py-3">
                  <span className="text-[11px] text-neutral-500">{t("ადგილი: „3“ ან გაყოფილი „3-4“. ცარიელი = არ ჩაწერილა.")}</span>
                  <button className="rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white">{t("შენახვა")}</button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
