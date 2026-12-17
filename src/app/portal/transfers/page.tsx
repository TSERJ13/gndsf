import PageTitle from "@/components/portal/PageTitle";
import { ArrowLeftRight, ArrowRight, Check, Clock, Inbox, Send, X } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { fmtDate } from "@/lib/labels";
import { approveTransfer, rejectTransfer, cancelTransfer } from "./actions";
import RequestForm from "./RequestForm";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ტრანსფერები · პორტალი") };
}

export default async function TransfersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const t = await getT();
  const user = await requireUser();
  const scope = clubScope(user);
  const isRegistryAdmin = user.role !== "CLUB_MANAGER" && can(user, "TRANSFER_REVIEW");
  if (!isRegistryAdmin && user.role !== "CLUB_MANAGER") redirect("/portal");

  const { ok, error } = await searchParams;

  const [requests, clubs] = await Promise.all([
    db.clubTransferRequest.findMany({
      where: scope ? { OR: [{ fromClubId: scope.clubId }, { toClubId: scope.clubId }] } : {},
      include: { athlete: true, fromClub: true, toClub: true },
      orderBy: { createdAt: "desc" },
    }),
    isRegistryAdmin ? db.club.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }) : null,
  ]);

  const pending = requests.filter((r) => r.status === "PENDING");
  const incoming = scope ? pending.filter((r) => r.fromClubId === scope.clubId) : pending;
  const outgoing = scope ? pending.filter((r) => r.toClubId === scope.clubId) : [];
  const history = requests.filter((r) => r.status !== "PENDING").slice(0, 20);

  type Row = (typeof requests)[number];
  const initials = (r: Row) => `${r.athlete.firstName[0] ?? ""}${r.athlete.lastName[0] ?? ""}`;
  const person = (r: Row) => (
    <>
      {r.athlete.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={r.athlete.photoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[12px] font-bold text-neutral-500">{initials(r)}</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-neutral-900">
          {r.athlete.firstName} {r.athlete.lastName} <span className="font-normal tabular-nums text-neutral-400">· {r.athlete.gid}</span>
        </span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12px] text-neutral-500">
          <span className="truncate">{r.fromClub ? clubDisplay(r.fromClub) : t("უკლუბო")}</span>
          <ArrowRight size={12} className="shrink-0 text-neutral-300" />
          <span className="truncate font-semibold text-neutral-700">{clubDisplay(r.toClub)}</span>
          <span className="shrink-0 text-neutral-300">·</span>
          <span className="shrink-0 tabular-nums">{fmtDate(r.createdAt, t.lang)}</span>
        </span>
      </span>
    </>
  );
  const card = "overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm";
  const head = (Icon: typeof Inbox, title: string, sub: string, n: number) => (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E0F]/10 text-[#8B1E0F]"><Icon size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-neutral-900">{title}</span>
        <span className="block text-[12px] text-neutral-500">{sub}</span>
      </span>
      {n > 0 && <span className="rounded-full bg-[#8B1E0F] px-2.5 py-0.5 text-[12px] font-bold tabular-nums text-white">{n}</span>}
    </div>
  );
  const empty = (text: string) => <p className="border-t border-neutral-100 px-4 py-5 text-center text-[13px] text-neutral-400">{text}</p>;

  const steps = [
    { n: 1, title: t("მოთხოვნა"), text: t("ჩაწერეთ GID და გააგზავნეთ") },
    { n: 2, title: t("დადასტურება"), text: t("ამჟამინდელი კლუბი ან ფედერაცია ადასტურებს") },
    { n: 3, title: t("გადმოსვლა"), text: t("სპორტსმენი თქვენს სიაშია, შედეგები ძველ კლუბთან რჩება") },
  ];

  return (
    <div>
      <PageTitle icon={ArrowLeftRight}>{t("ტრანსფერები")}</PageTitle>

      {ok && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-[13.5px] text-green-800">
          <Check size={16} className="shrink-0" />
          {ok === "requested" && t("მოთხოვნა გაიგზავნა — კლუბს ელფოსტაც მიუვა.")}
          {ok === "approved" && t("ტრანსფერი დადასტურდა.")}
          {ok === "rejected" && t("ტრანსფერი უარყოფილია.")}
          {ok === "cancelled" && t("მოთხოვნა გაუქმდა.")}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-[13.5px] text-red-800">
          {error === "not_found" && t("სპორტსმენი ამ GID-ით ვერ მოიძებნა.")}
          {error === "already_in_club" && t("სპორტსმენი უკვე ამ კლუბშია.")}
          {error === "pending_exists" && t("ამ სპორტსმენზე ტრანსფერის მოთხოვნა უკვე არსებობს.")}
          {error === "unauthorized" && t("თქვენ არ გაქვთ ამ მოქმედების უფლება.")}
        </p>
      )}

      <ol className="mt-4 grid divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {steps.map((s) => (
          <li key={s.n} className="flex items-start gap-2.5 px-3.5 py-2.5">
            <span className="mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F] text-[12px] font-bold text-white">{s.n}</span>
            <span className="min-w-0">
              <span className="block text-[13px] font-bold text-neutral-900">{s.title}</span>
              <span className="block text-[11.5px] leading-snug text-neutral-500">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 lg:sticky lg:top-4 lg:order-2">
          <RequestForm clubs={clubs ?? undefined} />
        </div>

        <div className="min-w-0 space-y-4 lg:order-1">
          <section className={card}>
            {head(Inbox, scope ? t("შემოსული მოთხოვნები") : t("განსახილველი მოთხოვნები"), scope ? t("სხვა კლუბები ითხოვენ თქვენს სპორტსმენებს") : t("ყველა მოლოდინში მყოფი ტრანსფერი"), incoming.length)}
            {incoming.length === 0
              ? empty(t("აქტიური მოთხოვნები არ არის."))
              : incoming.map((r) => (
                  <div key={r.id} className="border-t border-neutral-100 px-4 py-3">
                    <div className="flex items-center gap-3">{person(r)}</div>
                    <div className="mt-2.5 flex gap-2 pl-[52px]">
                      <form action={approveTransfer}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-green-600 px-3.5 text-[13px] font-bold text-white active:scale-[0.98]">
                          <Check size={15} />
                          {t("დადასტურება")}
                        </button>
                      </form>
                      <form action={rejectTransfer}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 text-[13px] font-semibold text-neutral-700 hover:border-red-200 hover:text-red-700">
                          <X size={15} />
                          {t("უარყოფა")}
                        </button>
                      </form>
                    </div>
                  </div>
                ))}
          </section>

          {scope && (
            <section className={card}>
              {head(Send, t("ჩემი მოთხოვნები"), t("ელოდება მეორე კლუბის პასუხს"), outgoing.length)}
              {outgoing.length === 0
                ? empty(t("გაგზავნილი მოთხოვნა არ არის."))
                : outgoing.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-3">
                      {person(r)}
                      <span className="hidden shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11.5px] font-bold text-amber-800 sm:inline-flex">
                        <Clock size={12} />
                        {t("მოლოდინში")}
                      </span>
                      <form action={cancelTransfer}>
                        <input type="hidden" name="id" value={r.id} />
                        <button aria-label={t("გაუქმება")} title={t("გაუქმება")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-neutral-400 hover:bg-red-50 hover:text-red-600">
                          <X size={17} />
                        </button>
                      </form>
                    </div>
                  ))}
            </section>
          )}

          <section className={card}>
            <div className="px-4 py-3.5 text-[15px] font-bold text-neutral-900">{t("ისტორია")}</div>
            {history.length === 0
              ? empty(t("ისტორია ცარიელია."))
              : history.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 border-t border-neutral-100 px-4 py-3">
                    {person(r)}
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${r.status === "APPROVED" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                      {r.status === "APPROVED" ? t("დადასტურდა") : t("უარყოფილია")}
                    </span>
                  </div>
                ))}
          </section>
        </div>
      </div>
    </div>
  );
}
