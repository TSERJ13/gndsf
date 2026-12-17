import { db } from "@/lib/db";
import { requireUser, clubScope } from "@/lib/rbac";
import CategoryTransitions from "@/components/CategoryTransitions";
import TodoList from "./TodoList";
import WorkspaceCalendar, { type CalItem } from "./WorkspaceCalendar";
import BackLink from "@/components/portal/BackLink";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სამუშაო სივრცე") };
}

export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ notify?: string }>;
}) {
  const t = await getT();
  const user = await requireUser();
  const scope = clubScope(user);
  const { notify } = await searchParams;

  const tasks = await db.adminTask.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  const staff = !scope;
  const [competitions, events] = await Promise.all([
    db.competition.findMany({
      where: staff ? {} : { OR: [{ isPublished: true }, { categories: { some: {} } }] },
      select: { id: true, name: true, nameEn: true, city: true, startDate: true, _count: { select: { registrations: scope ? { where: { clubId: scope.clubId } } : true } } },
      orderBy: { startDate: "asc" },
    }),
    db.calendarEvent.findMany({ orderBy: { date: "asc" } }),
  ]);
  const en = t.lang === "en";
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const taken = new Set(competitions.map((c) => `${day(c.startDate)}|${c.city.trim()}`));
  const items: CalItem[] = [
    ...competitions.map((c) => {
      const mine = !!scope && c._count.registrations > 0;
      return {
        id: c.id,
        name: (en && c.nameEn) || c.name,
        date: c.startDate.toISOString(),
        city: c.city,
        mine,
        href: staff ? `/portal/competitions/${c.id}` : mine ? `/portal/tournaments/${c.id}` : `/competitions/${c.id}`,
      };
    }),
    ...events
      .filter((e) => !taken.has(`${day(e.date)}|${e.city.trim()}`))
      .map((e) => ({ id: e.id, name: ((en && e.titleEn) || e.title).replace(/\s*\([^)]*\)\s*$/, ""), date: e.date.toISOString(), city: e.city, href: e.link || "/calendar" })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div>
      <BackLink />
      <h1 className="text-[26px] font-bold leading-tight text-neutral-900">{t("სამუშაო სივრცე")}</h1>
      <p className="mt-1 text-[12.5px] text-neutral-500">{t("ჩანაწერები, კალენდარი და მნიშვნელოვანი ცვლილებები.")}</p>

      {notify === "failed" && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {t("შეტყობინების გაგზავნა ვერ მოხერხდა — სცადეთ ხელახლა.")}
        </p>
      )}
      {notify === "config" && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {t("ფოსტის გაგზავნა არ არის კონფიგურირებული (SMTP).")}
        </p>
      )}

      <div className="mt-4">
        <CategoryTransitions
          clubId={user.role === "CLUB_MANAGER" ? (user.clubId ?? null) : null}
          role={user.role}
          notified={notify === "sent"}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <TodoList initialTasks={tasks} />
        <WorkspaceCalendar items={items} />
      </div>
    </div>
  );
}
