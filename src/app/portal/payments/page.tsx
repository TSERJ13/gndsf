import PageTitle from "@/components/portal/PageTitle";
import { redirect } from "next/navigation";
import { Minus, Plus, Wallet } from "lucide-react";
import { requireUser, clubScope } from "@/lib/rbac";
import { loadClubLedger } from "@/lib/clubTournament";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("გადახდების ჟურნალი · პანელი") };
}

// The club's payments journal: fees athletes brought in, money handed to
// tournament organizers, grouped by month.
export default async function PaymentsPage() {
  const t = await getT();
  const user = await requireUser();
  const scope = clubScope(user);
  if (!scope) redirect("/portal");
  const items = await loadClubLedger(scope.clubId, undefined, t.lang);
  const month = (d: Date) => new Intl.DateTimeFormat((t.lang === "en" ? "en-GB" : "ka-GE"), { month: "long", year: "numeric", timeZone: "Asia/Tbilisi" }).format(d);
  const day = (d: Date) => new Intl.DateTimeFormat((t.lang === "en" ? "en-GB" : "ka-GE"), { day: "numeric", month: "long", timeZone: "Asia/Tbilisi" }).format(d);
  const months = [...new Set(items.map((i) => month(i.at)))];
  const sum = (dir: "in" | "out") => items.filter((i) => i.dir === dir).reduce((s, i) => s + i.amount, 0);
  const cur = items[0]?.cur ?? "₾";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageTitle icon={Wallet}>{t("გადახდების ჟურნალი")}</PageTitle>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <div className="text-[22px] font-black tabular-nums text-green-700">+{sum("in")}{cur}</div>
          <div className="text-[12.5px] text-neutral-500">{t("ათლეტებისგან მიღებული")}</div>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <div className="text-[22px] font-black tabular-nums text-[#8B1E0F]">−{sum("out")}{cur}</div>
          <div className="text-[12.5px] text-neutral-500">{t("ორგანიზატორებს გადახდილი")}</div>
        </div>
      </div>
      {items.length === 0 && <p className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-neutral-500">{t("ჯერ გადახდა არ არის.")}</p>}
      {months.map((m) => (
        <section key={m} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
          <div className="bg-neutral-50 px-4 py-2 text-[12px] font-bold uppercase tracking-wider text-neutral-500">{m}</div>
          {items.filter((i) => month(i.at) === m).map((it) => (
            <div key={it.key} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-3">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${it.dir === "in" ? "bg-green-50 text-green-700" : "bg-[#8B1E0F]/10 text-[#8B1E0F]"}`}>
                {it.dir === "in" ? <Plus size={17} /> : <Minus size={17} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-neutral-900">{it.label}</span>
                <span className="block truncate text-[12px] text-neutral-500">{day(it.at)} · {it.comp}{it.note ? ` · ${it.note}` : ""}</span>
              </span>
              <span className={`shrink-0 text-[15px] font-bold tabular-nums ${it.dir === "in" ? "text-green-700" : "text-[#8B1E0F]"}`}>{it.dir === "in" ? "+" : "−"}{it.amount}{it.cur}</span>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
