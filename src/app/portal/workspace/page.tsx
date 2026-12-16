import { db } from "@/lib/db";
import { requireUser, clubScope } from "@/lib/rbac";
import CategoryTransitions from "@/components/CategoryTransitions";
import TodoList from "./TodoList";
import WorkspaceCalendar from "./WorkspaceCalendar";
import BackLink from "@/components/portal/BackLink";
import { CalendarDays } from "lucide-react";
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

  const competitions = await db.competition.findMany({
    select: { id: true, name: true, startDate: true },
    orderBy: { startDate: "asc" },
  });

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

      <div className="mt-5">
        <CategoryTransitions
          clubId={user.role === "CLUB_MANAGER" ? (user.clubId ?? null) : null}
          role={user.role}
          notified={notify === "sent"}
        />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:p-5">
          <TodoList initialTasks={tasks} />
        </section>
        <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:p-5">
          <h2 className="mb-4 flex items-center gap-2 text-[16px] font-bold text-neutral-900">
            <CalendarDays size={19} className="text-[#8B1E0F]" />
            {t("კალენდარი")}
          </h2>
          <WorkspaceCalendar competitions={competitions} />
        </section>
      </div>
    </div>
  );
}
