import Select from "@/components/Select";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireCompAccess } from "@/lib/compAccess";
import { fmtDate } from "@/lib/labels";
import { FORMAT_LABEL, GENDER_LABEL, birthYears, competitionDays, yearsLabel } from "@/lib/tournament";
import { addCategory, addFromLibrary, deleteCategory, renumber, saveRegSettings, updateCategory } from "./actions";
import { getT } from "@/lib/i18n/server";
import BackLink from "@/components/portal/BackLink";

export const dynamic = "force-dynamic";

const input = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
const label = "block text-xs font-medium text-neutral-500";
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const dayLabel = (d: Date, lang: "ka" | "en" = "ka") => new Intl.DateTimeFormat((lang === "en" ? "en-GB" : "ka-GE"), { day: "numeric", month: "long", timeZone: "UTC" }).format(d);
const toLocal = (d: Date) => new Date(d.getTime() + 4 * 3600_000).toISOString().slice(0, 16);

async function CategoryFields({
  year,
  days,
  c,
}: {
  year: number;
  days: Date[];
  c?: { group: string; name: string; format: string; minAge: number | null; maxAge: number | null; dances: string; fee: number | null; day: Date | null; startTime: string | null; gender: string | null };
}) {
  const t = await getT();
  const y = c ? birthYears(c.minAge, c.maxAge, year) : { from: null, to: null };
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <div className="col-span-2">
        <label className={label}>{t("სახელი *")}</label>
        <input name="name" required defaultValue={c?.name} className={`${input} mt-1`} />
      </div>
      <div className="col-span-2">
        <label className={label}>{t("ჯგუფი")}</label>
        <input name="group" defaultValue={c?.group} placeholder={t("მაგ. Solo Ladies Latin")} className={`${input} mt-1`} />
      </div>
      <div>
        <label className={label}>{t("ფორმატი")}</label>
        <Select name="format" defaultValue={c?.format ?? "SOLO"} className={`${input} mt-1`}>
          {Object.entries(FORMAT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      <div>
        <label className={label}>{t("ფასი")}</label>
        <input name="fee" type="number" min={0} defaultValue={c?.fee ?? ""} className={`${input} mt-1`} />
      </div>
      <div>
        <label className={label}>{t("დაბ. წელი — დან")}</label>
        <input name="yearFrom" type="number" defaultValue={y.from ?? ""} placeholder={t("ცარიელი = უფროსი")} className={`${input} mt-1`} />
      </div>
      <div>
        <label className={label}>{t("დაბ. წელი — მდე")}</label>
        <input name="yearTo" type="number" defaultValue={y.to ?? ""} placeholder={t("ცარიელი = უმცროსი")} className={`${input} mt-1`} />
      </div>
      <div className="col-span-2 md:col-span-1">
        <label className={label}>{t("ვისთვის")}</label>
        <Select name="gender" defaultValue={c?.gender ?? ""} className={`${input} mt-1`}>
          <option value="">{t("ყველა")}</option>
          <option value="FEMALE">{t("მხოლოდ გოგონები")}</option>
          <option value="MALE">{t("მხოლოდ ბიჭები")}</option>
        </Select>
      </div>
      <div className="col-span-2 md:col-span-3">
        <label className={label}>{t("ცეკვები")}</label>
        <input name="dances" defaultValue={c?.dances} placeholder="W T V F Q" className={`${input} mt-1`} />
      </div>
      <div>
        <label className={label}>{t("დღე")}</label>
        <Select name="day" defaultValue={c?.day ? dayKey(c.day) : ""} className={`${input} mt-1`}>
          <option value="">—</option>
          {days.map((d) => <option key={dayKey(d)} value={dayKey(d)}>{dayLabel(d, t.lang)}</option>)}
        </Select>
      </div>
      <div>
        <label className={label}>{t("დრო")}</label>
        <input name="startTime" type="time" defaultValue={c?.startTime ?? ""} className={`${input} mt-1`} />
      </div>
    </div>
  );
}

export default async function TournamentRegistration({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string; n?: string }>;
}) {
  const t = await getT();
  const { id } = await params;
  const { access } = await requireCompAccess(id);
  const { ok, error, n } = await searchParams;

  const comp = await db.competition.findUnique({
    where: { id },
    include: { categories: { orderBy: [{ number: "asc" }, { createdAt: "asc" }] }, _count: { select: { registrations: true } } },
  });
  if (!comp) notFound();
  const templates = await db.categoryTemplate.findMany({ orderBy: { sortOrder: "asc" } });
  const organizers = access === "manage"
    ? await db.user.findMany({ where: { role: "SEMINAR_ORGANIZER", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true } })
    : [];

  const year = comp.startDate.getUTCFullYear();
  const days = competitionDays(comp.startDate, comp.endDate);
  const have = new Set(comp.categories.map((c) => c.name));
  const tplGroups = [...new Set(templates.map((tx) => tx.group))].map((g) => ({ g, items: templates.filter((tx) => tx.group === g) }));
  const cur = comp.currency === "EUR" ? "€" : comp.currency === "USD" ? "$" : "₾";

  return (
    <div className="space-y-6">
      <div>
        <BackLink href={access === "manage" ? `/portal/competitions/${comp.id}` : "/portal/tournaments"} label={access === "manage" ? "შეჯიბრება" : "ტურნირები"} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[24px] font-bold leading-tight text-neutral-900">{t("ტურნირის კატეგორიები")}</h1>
          <Link href={`/portal/competitions/${comp.id}/entries`} className="rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
            {t("რეგისტრაციები (")}{comp._count.registrations}) →
          </Link>
        </div>
        <p className="mt-1 text-sm text-neutral-500">
          {t(comp.city)} · {fmtDate(comp.startDate, t.lang)}{comp.endDate && dayKey(comp.endDate) !== dayKey(comp.startDate) ? ` – ${fmtDate(comp.endDate, t.lang)}` : ""} {t("· დაბადების წლები ითვლება")} {year} {t("წლის მიხედვით (WDSF)")}
        </p>
      </div>

      {ok && <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{ok === "added" ? `${t("დაემატა")} ${n ?? 0} ${t("კატეგორია")}.` : ok === "deleted" ? t("წაიშალა.") : t("შენახულია.")}</p>}
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error === "pick" ? t("მონიშნეთ მინიმუმ ერთი კატეგორია.") : t("შეავსეთ სახელი.")}</p>}

      {/* Registration settings */}
      <form action={saveRegSettings} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:p-5">
        <input type="hidden" name="id" value={comp.id} />
        <h2 className="font-semibold text-neutral-900">{t("რეგისტრაცია")}</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3 md:items-end">
          <label className="flex items-center gap-2 text-sm text-neutral-800">
            <input type="checkbox" name="registrationOpen" defaultChecked={comp.registrationOpen} className="h-4 w-4" />
            {t("რეგისტრაცია ღიაა")}
          </label>
          <div>
            <label className={label}>{t("ბოლო ვადა (თბილისის დრო)")}</label>
            <input type="datetime-local" name="registrationDeadline" defaultValue={comp.registrationDeadline ? toLocal(comp.registrationDeadline) : ""} className={`${input} mt-1`} />
          </div>
          <div>
            <label className={label}>{t("ვალუტა")}</label>
            <Select name="currency" defaultValue={comp.currency} className={`${input} mt-1`}>
              <option value="GEL">{t("₾ ლარი")}</option>
              <option value="EUR">{t("€ ევრო")}</option>
              <option value="USD">{t("$ დოლარი")}</option>
            </Select>
          </div>
          <div className="md:col-span-3 grid gap-3 md:grid-cols-2">
            <div>
              <label className={label}>{t("მხარდამჭერი (საჯარო გვერდზე)")}</label>
              <input name="supporters" defaultValue={comp.supporters ?? ""} placeholder={t("მაგ. საქართველოს სპორტის სამინისტრო")} className={`${input} mt-1`} />
            </div>
            <div>
              <label className={label}>{t("მხარდამჭერი (ინგლისურად)")}</label>
              <input name="supportersEn" defaultValue={comp.supportersEn ?? ""} placeholder="e.g. Ministry of Sport of Georgia" className={`${input} mt-1`} />
            </div>
          </div>
          {access === "manage" && (
            <div className="md:col-span-3">
              <label className={label}>{t("ორგანიზატორი (ხედავს და მართავს მხოლოდ ამ ტურნირს)")}</label>
              <Select name="organizerId" defaultValue={comp.organizerId ?? ""} className={`${input} mt-1`}>
                <option value="">{t("— არ არის მიბმული —")}</option>
                {organizers.map((o) => <option key={o.id} value={o.id}>{o.name}{o.email ? ` · ${o.email}` : ""}</option>)}
              </Select>
              <p className="mt-1 text-[11px] text-neutral-400">{t("ანგარიში ჯერ შექმენით: მომხმარებლები → ახალი → როლი „ორგანიზატორი“. ერთი ორგანიზატორი შეიძლება რამდენიმე ტურნირს და სემინარს მართავდეს.")}</p>
            </div>
          )}
        </div>
        <button className="mt-4 rounded-xl bg-neutral-900 px-4 py-2 text-sm font-semibold text-white">{t("შენახვა")}</button>
      </form>

      {/* Library */}
      <details open={comp.categories.length === 0} className="group rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 md:p-5">
          <span>
            <span className="block font-semibold text-neutral-900">{t("სტანდარტული კატეგორიებიდან დამატება")}</span>
            <span className="block text-xs text-neutral-500">{templates.length} {t("კატეგორია · უკვე დამატებული გამოტოვდება")}</span>
          </span>
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-neutral-400 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
        </summary>
        <form action={addFromLibrary} className="border-t border-neutral-100 p-4 md:p-5">
          <input type="hidden" name="id" value={comp.id} />
          <div className="space-y-5">
            {tplGroups.map(({ g, items }) => (
              <fieldset key={g}>
                <legend className="text-xs font-semibold uppercase tracking-wider text-[#8B1E0F]">{g}</legend>
                <div className="mt-2 grid gap-1 md:grid-cols-2">
                  {items.map((tx) => (
                    <label key={tx.id} className={`flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm ${have.has(tx.name) ? "opacity-40" : "hover:bg-neutral-50"}`}>
                      <input type="checkbox" name="tpl" value={tx.id} defaultChecked={!have.has(tx.name)} disabled={have.has(tx.name)} className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-neutral-900">{tx.name}</span>
                        <span className="block text-xs text-neutral-500">{tx.gender ? `${t(GENDER_LABEL[tx.gender])} · ` : ""}{yearsLabel(tx.minAge, tx.maxAge, year)}{tx.dances ? ` · ${tx.dances}` : ""}{tx.fee != null ? ` · ${tx.fee}${cur}` : ""}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <button className="mt-5 w-full rounded-xl bg-[#8B1E0F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#741909] md:w-auto">{t("მონიშნულების დამატება")}</button>
        </form>
      </details>

      {/* Categories of this tournament */}
      <section>
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-lg font-bold text-neutral-900">{t("კატეგორიები")} <span className="text-neutral-400">({comp.categories.length})</span></h2>
          {comp.categories.length > 0 && (
            <form action={renumber}>
              <input type="hidden" name="id" value={comp.id} />
              <button className="text-xs text-neutral-500 underline">{t("ნომრების გასწორება 1-დან")}</button>
            </form>
          )}
        </div>
        {comp.categories.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">{t("ჯერ კატეგორია არ არის — დაამატეთ სტანდარტულებიდან ან ხელით.")}</p>
        ) : (
          <div className="mt-3 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            {comp.categories.map((c, i) => (
              <div key={c.id} id={`c-${c.id}`}>
                {(i === 0 || comp.categories[i - 1].group !== c.group) && (
                  <div className="border-b border-neutral-200 bg-[#f3e9e7] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#8B1E0F]">{c.group}</div>
                )}
                <details className="group border-b border-neutral-100 last:border-0">
                  <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 hover:bg-neutral-50">
                    <span className="w-7 shrink-0 pt-0.5 text-right text-sm font-semibold tabular-nums text-neutral-400">{c.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-neutral-900">{c.name}</span>
                      <span className="mt-0.5 block text-xs text-neutral-500">
                        {t(FORMAT_LABEL[c.format])}{c.gender ? ` · ${t(GENDER_LABEL[c.gender])}` : ""} · {yearsLabel(c.minAge, c.maxAge, year)}{c.dances ? ` · ${c.dances}` : ""}
                        {c.day ? ` · ${dayLabel(c.day, t.lang)}` : ""}{c.startTime ? ` ${c.startTime}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-neutral-900">{c.fee != null ? `${c.fee}${cur}` : "—"}</span>
                  </summary>
                  <div className="bg-neutral-50 px-4 pb-4 pt-2">
                    <form action={updateCategory}>
                      <input type="hidden" name="catId" value={c.id} />
                      <div className="mb-3 w-24">
                        <label className={label}>{t("ნომერი")}</label>
                        <input name="number" type="number" min={1} defaultValue={c.number} className={`${input} mt-1`} />
                      </div>
                      <CategoryFields year={year} days={days} c={c} />
                      <button className="mt-3 rounded-xl bg-neutral-900 px-4 py-2 text-sm font-semibold text-white">{t("შენახვა")}</button>
                    </form>
                    <form action={deleteCategory} className="mt-2">
                      <input type="hidden" name="catId" value={c.id} />
                      <button className="text-xs text-red-700 underline">{t("კატეგორიის წაშლა")}</button>
                    </form>
                  </div>
                </details>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Custom category */}
      <details className="group rounded-2xl border border-neutral-200 bg-white shadow-sm">
        <summary className="cursor-pointer list-none p-4 font-semibold text-neutral-900 md:p-5">{t("+ კატეგორიის ხელით დამატება")}</summary>
        <form action={addCategory} className="border-t border-neutral-100 p-4 md:p-5">
          <input type="hidden" name="id" value={comp.id} />
          <CategoryFields year={year} days={days} />
          <button className="mt-4 rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white">{t("დამატება")}</button>
        </form>
      </details>
    </div>
  );
}
