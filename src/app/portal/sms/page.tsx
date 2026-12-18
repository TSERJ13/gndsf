import { AlertTriangle, MessageSquareText, Trash2 } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import ConfirmButton from "@/components/portal/ConfirmButton";
import { db } from "@/lib/db";
import { requireCap } from "@/lib/rbac";
import { smsConfigured } from "@/lib/gosms";
import { fmtDate } from "@/lib/labels";
import { getT } from "@/lib/i18n/server";
import { deleteSmsCampaign } from "./actions";
import { loadSmsDirectory } from "./recipients";
import SmsComposer from "./SmsComposer";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // big sends run inside the server action

export async function generateMetadata() {
  const t = await getT();
  return { title: t("SMS მენეჯერი · ადმინი") };
}

const AUD: Record<string, string> = { studios: "სტუდიები", athletes: "ათლეტები", manual: "ნომრები" };

export default async function SmsPage({ searchParams }: { searchParams: Promise<{ club?: string }> }) {
  const t = await getT();
  await requireCap("SMS_SEND");
  const sp = await searchParams;
  const [{ clubs, athletes }, history] = await Promise.all([
    loadSmsDirectory(),
    db.smsCampaign.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { recipients: { where: { ok: false }, select: { id: true, name: true, phone: true, error: true } } },
    }),
  ]);
  const configured = smsConfigured();
  const initialClub = sp.club && clubs.some((c) => c.id === sp.club) ? sp.club : undefined;

  async function remove(fd: FormData) {
    "use server";
    await deleteSmsCampaign(String(fd.get("id")));
  }

  return (
    <div className="space-y-6">
      <PageTitle icon={MessageSquareText} subtitle={t("SMS სტუდიებს, ათლეტებს ან ნებისმიერ ნომერს. ღილაკი „სახელი“ ტექსტში თითოეული ადრესატის სახელს ჩასვამს.")}>
        {t("SMS მენეჯერი")}
      </PageTitle>

      {!configured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[14px] text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            <div className="font-bold">{t("SMS სერვისი არ არის ჩართული")}</div>
            <p className="text-[13px] text-amber-800">{t("GOSMS_API_KEY უნდა დაემატოს Vercel-ის Environment Variables-ში.")}</p>
          </div>
        </div>
      )}

      <SmsComposer clubs={clubs} athletes={athletes} configured={configured} initialClub={initialClub} />

      <section>
        <h2 className="mb-3 text-[13px] font-bold text-neutral-500">{t("გაგზავნილი")}</h2>
        {history.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-neutral-300 bg-white px-4 py-8 text-center text-sm text-neutral-400">{t("ჯერ არაფერი გაგზავნილა.")}</p>
        ) : (
          <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            {history.map((m) => (
              <li key={m.id} className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-[14px] text-neutral-800">{m.text}</p>
                  <form action={remove}>
                    <input type="hidden" name="id" value={m.id} />
                    <ConfirmButton message={t("ჩანაწერი ისტორიიდან წაიშლება.")} title={t("წაშლა")} className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600">
                      <Trash2 size={16} />
                    </ConfirmButton>
                  </form>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-semibold text-neutral-600">{t(AUD[m.audience] ?? m.audience)}</span>
                  <span className="rounded-full bg-green-50 px-2.5 py-0.5 font-bold text-green-800">{t("გაიგზავნა")} {m.sent}/{m.total}</span>
                  {m.failed > 0 && <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-bold text-red-700">{t("ვერ გაიგზავნა:")} {m.failed}</span>}
                  <span className="tabular-nums text-neutral-400">{fmtDate(m.createdAt, t.lang)}</span>
                </div>
                {m.recipients.length > 0 && (
                  <details className="mt-2 text-[12.5px]">
                    <summary className="cursor-pointer font-semibold text-red-700">{t("ვის ვერ მიუვიდა")}</summary>
                    <ul className="mt-1.5 space-y-0.5 text-neutral-600">
                      {m.recipients.map((r) => (
                        <li key={r.id}>{r.name} · {r.phone}{r.error ? ` — ${r.error}` : ""}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
