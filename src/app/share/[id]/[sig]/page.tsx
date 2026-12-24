import { matchesAll } from "@/lib/textMatch";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { loadReport } from "@/lib/seminar-report";
import { REG_STATUS_LABELS, REQUEST_STATUS_LABELS, ROLE_LABELS, examLabel, fmtDateTime, fmtDay } from "@/lib/seminars";
import { shareCookieName, verifyCookie, verifySig } from "@/lib/seminar-share";
import { lockShare, unlockShare } from "./actions";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სემინარი"), robots: { index: false, follow: false, nocache: true } };
}

const card = "rounded-xl border border-neutral-200 bg-white p-4 shadow-sm";
const tabs = [["people", "მონაწილეები"], ["judges", "სამსაჯო გამოცდა"], ["requests", "ინდივიდუალური"]] as const;

export default async function SharePage({
  params, searchParams,
}: {
  params: Promise<{ id: string; sig: string }>;
  searchParams: Promise<{ tab?: string; error?: string; q?: string }>;
}) {
  const t = await getT();
  const { id, sig } = await params;
  const sp = await searchParams;
  if (!verifySig(id, sig)) notFound();

  const unlocked = verifyCookie(id, (await cookies()).get(shareCookieName(id))?.value);
  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5">
        <form action={unlockShare} className={`${card} space-y-4 p-6`}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="sig" value={sig} />
          <h1 className="text-lg font-bold">{t("GNDSF · სემინარის სია")}</h1>
          <p className="text-sm text-neutral-500">{t("შეიყვანეთ კოდი ჩასახედად.")}</p>
          <input name="code" type="password" inputMode="numeric" autoComplete="off" autoFocus required placeholder={t("კოდი")} className="w-full rounded-lg border border-neutral-300 px-3 py-3 text-center text-xl tracking-[0.5em] outline-none focus:border-neutral-900" />
          {sp.error && <p className="text-sm text-red-700">{t("კოდი არასწორია.")}</p>}
          <button className="w-full rounded-lg bg-[#7a1620] px-4 py-3 font-medium text-white">{t("გახსნა")}</button>
        </form>
      </main>
    );
  }

  const r = await loadReport(id);
  if (!r) notFound();
  const s = r.seminar;
  const tab = tabs.some(([k]) => k === sp.tab) ? sp.tab! : "people";
  const q = (sp.q ?? "").trim().toLowerCase();
  const match = (txt: string) => matchesAll(q, [txt]);
  const people = s.registrations.filter((x) => x.role !== "JUDGE" && match(`${x.fullName} ${x.clubName ?? ""} ${x.phone ?? ""}`)).sort((a, b) => a.fullName.localeCompare(b.fullName, "ka"));
  const judges = s.registrations.filter((x) => x.role === "JUDGE" && match(`${x.fullName} ${x.clubName ?? ""} ${x.phone ?? ""}`)).sort((a, b) => (b.examCategory ?? 0) - (a.examCategory ?? 0) || a.fullName.localeCompare(b.fullName, "ka"));
  const reqs = s.requests.filter((x) => match(`${x.fullName ?? ""} ${x.partnerName ?? ""} ${x.clubName ?? ""} ${x.contactPhone ?? ""}`));
  const counts = { people: s.registrations.filter((x) => x.role !== "JUDGE").length, judges: s.registrations.filter((x) => x.role === "JUDGE").length, requests: s.requests.length };

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 md:py-10">
      <div className="rounded-2xl bg-gradient-to-br from-[#8a1a26] via-[#5e0f18] to-[#2a0709] p-5 text-white shadow-lg md:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold leading-tight md:text-2xl">{s.title}</h1>
            <p className="mt-1 text-sm text-white/75">{s.city} · {fmtDay(s.startDate, t.lang)} – {fmtDay(s.endDate, t.lang)}</p>
          </div>
          <form action={lockShare}>
            <input type="hidden" name="id" value={id} /><input type="hidden" name="sig" value={sig} />
            <button className="rounded-lg border border-white/30 px-3 py-1.5 text-xs hover:bg-white/10">{t("გასვლა")}</button>
          </form>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1">
        {tabs.map(([k, l]) => (
          <a key={k} href={`?tab=${k}`} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium ${tab === k ? "bg-white text-[#7a1620] shadow-sm" : "text-neutral-500"}`}>
            {t(l)}<span className="rounded-full bg-neutral-200/70 px-1.5 text-[11px]">{counts[k]}</span>
          </a>
        ))}
      </nav>

      <form className="flex gap-2">
        <input type="hidden" name="tab" value={tab} />
        <input name="q" defaultValue={sp.q ?? ""} placeholder={t("ძებნა: სახელი, სტუდია, ტელეფონი")} className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm" />
        <button className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white">{t("ძებნა")}</button>
      </form>

      {(tab === "people" || tab === "judges") && (() => {
        const list = tab === "people" ? people : judges;
        return (
          <div className="space-y-2">
            <p className="text-sm text-neutral-500">{t("ჩანაწერი:")} <b>{list.length}</b></p>
            <div className="hidden overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm md:block">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500">
                  <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">{t("სახელი")}</th><th className="px-3 py-2">{tab === "people" ? t("როლი") : t("კატეგორია")}</th><th className="px-3 py-2">{t("სტუდია")}</th><th className="px-3 py-2">{t("ტელეფონი")}</th><th className="px-3 py-2">{t("რეგისტრაცია")}</th><th className="px-3 py-2">{t("სტატუსი")}</th></tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {list.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-neutral-500">{t("ჩანაწერები არ არის.")}</td></tr>}
                  {list.map((x, i) => (
                    <tr key={x.id}>
                      <td className="px-3 py-2 text-xs text-neutral-400">{i + 1}</td>
                      <td className="px-3 py-2 font-medium">{x.fullName}</td>
                      <td className="px-3 py-2">{tab === "people" ? t(ROLE_LABELS[x.role]) : examLabel(x.examCategory) || "—"}</td>
                      <td className="px-3 py-2">{x.clubName ?? "—"}</td>
                      <td className="px-3 py-2 text-xs tabular-nums">{x.phone ?? "—"}</td>
                      <td className="px-3 py-2 text-xs text-neutral-500">{fmtDateTime(x.createdAt, t.lang)}</td>
                      <td className="px-3 py-2 text-xs">{t(REG_STATUS_LABELS[x.status])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-2 md:hidden">
              {list.map((x) => (
                <div key={x.id} className={card}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><div className="truncate font-semibold">{x.fullName}</div><div className="truncate text-xs text-neutral-500">{x.clubName ?? "—"}</div></div>
                    <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px]">{tab === "people" ? t(ROLE_LABELS[x.role]) : examLabel(x.examCategory) || "—"}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-neutral-600"><span className="tabular-nums">{x.phone ?? "—"}</span><span>{t(REG_STATUS_LABELS[x.status])}</span></div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {tab === "requests" && (
        <div className="space-y-2">
          <p className="text-sm text-neutral-500">{t("მოთხოვნა:")} <b>{reqs.length}</b></p>
          {reqs.length === 0 && <p className={`${card} text-center text-sm text-neutral-500`}>{t("მოთხოვნები არ არის.")}</p>}
          <div className="grid gap-3 md:grid-cols-2">
            {reqs.map((x) => (
              <div key={x.id} className={card}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold">{x.fullName ?? "—"}{x.partnerName ? ` + ${x.partnerName}` : ""}</div>
                    <div className="text-xs text-neutral-500">{x.clubName ?? "—"}</div>
                  </div>
                  <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px]">{t(REQUEST_STATUS_LABELS[x.status])}</span>
                </div>
                <div className="mt-2 space-y-0.5 text-xs text-neutral-600">
                  <div className="tabular-nums">{x.contactPhone ?? "—"}</div>
                  {x.coach?.name && <div>{t("ლექტორი:")} {x.coach.name}</div>}
                  {x.scheduledStart && <div>{t("დრო:")} {fmtDateTime(x.scheduledStart, t.lang)}</div>}
                  <div>{t("გაკვეთილი:")} {x.lessons}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
