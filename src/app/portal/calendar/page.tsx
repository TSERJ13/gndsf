import PageTitle from "@/components/portal/PageTitle";
import { CalendarDays } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole, REGISTRY_ADMINS } from "@/lib/rbac";
import { fmtDate } from "@/lib/labels";
import { createEvent, deleteEvent, saveEventColors, updateEvent } from "./actions";
import ConfirmButton from "@/components/portal/ConfirmButton";
import { EVENT_KINDS, eventKind, type EventColors, type EventKind } from "@/lib/eventColors";
import { getEventColors } from "@/lib/eventColorsDb";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("კალენდარი · ადმინი") };
}

const KIND_LABELS: Record<EventKind, string> = { geo: "საქართველო", intl: "საერთაშორისო", congress: "კონგრესი" };

async function TypeChoice({ intl, colors }: { intl: boolean; colors: EventColors }) {
  const t = await getT();
  return (
    <fieldset className="flex flex-wrap items-center gap-4 text-sm">
      <legend className="mb-1 text-xs uppercase tracking-wider text-neutral-500">{t("ტურნირის ტიპი")}</legend>
      {(["geo", "intl"] as const).map((kind) => (
        <label key={kind} className="flex items-center gap-2">
          <input type="radio" name="isIntl" value={kind === "intl" ? "on" : "off"} defaultChecked={intl === (kind === "intl")} />
          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: colors[kind] }} />
          {t(KIND_LABELS[kind])}
        </label>
      ))}
    </fieldset>
  );
}

export default async function AdminCalendar({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; edit?: string }>;
}) {
  const t = await getT();
  await requireRole(REGISTRY_ADMINS);
  const { ok, error, edit } = await searchParams;
  const events = await db.calendarEvent.findMany({ orderBy: { date: "asc" } });
  const colors = await getEventColors();

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div>
      <PageTitle icon={CalendarDays}>{t("კალენდარი")}</PageTitle>
      {ok && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {ok === "created" ? t("ივენთი დაემატა — უკვე ჩანს კალენდარში.") : ok === "updated" ? t("ცვლილებები შენახულია.") : ok === "colors" ? t("ფერები შენახულია.") : t("ივენთი წაიშალა.")}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error === "colors" ? t("ფერები ვერ შეინახა.") : t("სახელი, ქალაქი და თარიღი სავალდებულოა.")}
        </p>
      )}

      <form action={saveEventColors} className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-neutral-200 bg-white shadow-sm p-4 text-sm">
        <span className="font-semibold">{t("ფერები საიტზე")}</span>
        {EVENT_KINDS.map((kind) => (
          <label key={`${kind}-${colors[kind]}`} className="flex items-center gap-2">
            <input type="color" name={kind} defaultValue={colors[kind]} className="h-8 w-10 cursor-pointer rounded-lg border border-neutral-300 bg-white" />
            {t(KIND_LABELS[kind])}
          </label>
        ))}
        <button className="rounded-xl bg-[#8B1E0F] px-4 py-2 font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
        <button name="reset" value="1" className="text-neutral-500 underline">{t("საწყისი ფერები")}</button>
        <span className="w-full text-xs text-neutral-500">{t("კონგრესის ფერი ეძლევა ივენთს, რომლის დასახელებაშიც წერია „კონგრესი“.")}</span>
      </form>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ul className="h-fit divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {events.map((e) => (
            <li key={e.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium">
                    {e.title}
                    <span className="ml-2 rounded px-1.5 py-0.5 text-xs text-white" style={{ backgroundColor: colors[eventKind(e)] }}>
                      {t(KIND_LABELS[eventKind(e)])}
                    </span>
                    {+e.date < Date.now() && (
                      <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-500">{t("გასული")}</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs tabular-nums text-neutral-500">
                    {t(e.city)} · {fmtDate(e.date, t.lang)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a href={`?edit=${e.id}`} className="rounded-lg border border-neutral-300 px-3 py-1 text-xs text-neutral-700 hover:bg-neutral-50">
                    {t("ჩასწორება")}
                  </a>
                  <form action={deleteEvent}>
                    <input type="hidden" name="id" value={e.id} />
                    <ConfirmButton message={t("წავშალო ეს ივენთი?")} className="rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-50">
                      {t("წაშლა")}
                    </ConfirmButton>
                  </form>
                </div>
              </div>
              {edit === e.id && (
                <form action={updateEvent} className="mt-3 grid gap-3 rounded-lg bg-neutral-50 p-3 sm:grid-cols-2">
                  <input type="hidden" name="id" value={e.id} />
                  <div>
                    <label className={label}>{t("დასახელება")}</label>
                    <input name="title" required defaultValue={e.title} className={input} />
                  </div>
                  <div>
                    <label className={label}>{t("ქალაქი")}</label>
                    <input name="city" required defaultValue={e.city} className={input} />
                  </div>
                  <div>
                    <label className={label}>{t("თარიღი")}</label>
                    <input name="date" type="date" required defaultValue={e.date.toISOString().slice(0, 10)} className={input} />
                  </div>
                  <div>
                    <label className={label}>{t("ბმული")}</label>
                    <input name="link" defaultValue={e.link ?? ""} className={input} />
                  </div>
                  <TypeChoice intl={e.isIntl} colors={colors} />
                  <div className="flex justify-end gap-2 sm:col-span-2">
                    <a href="/portal/calendar" className="rounded-lg border border-neutral-300 px-4 py-2 text-sm">{t("გაუქმება")}</a>
                    <button className="rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">{t("შენახვა")}</button>
                  </div>
                </form>
              )}
            </li>
          ))}
          {events.length === 0 && <li className="px-4 py-6 text-sm text-neutral-500">{t("ივენთები არ არის.")}</li>}
        </ul>

        <form action={createEvent} className="h-fit rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("ახალი ივენთი")}</h2>
          <div className="mt-4 space-y-3">
            <div>
              <label className={label} htmlFor="title">{t("დასახელება")}</label>
              <input id="title" name="title" required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="city">{t("ქალაქი")}</label>
              <input id="city" name="city" required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="date">{t("თარიღი")}</label>
              <input id="date" name="date" type="date" required className={input} />
            </div>
            <div>
              <label className={label} htmlFor="link">{t("ბმული (არასავალდებულო)")}</label>
              <input id="link" name="link" type="url" placeholder="https://" className={input} />
            </div>
            <TypeChoice intl={false} colors={colors} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="notifyPush" className="h-4 w-4" />
              {t("აპის შეტყობინება (push) ყველას")}
            </label>
            <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
              {t("დამატება")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
