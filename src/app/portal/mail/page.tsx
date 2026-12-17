import { Mail } from "lucide-react";
import PageTitle from "@/components/portal/PageTitle";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireCapability } from "@/lib/permissions";
import { decrypt } from "@/lib/crypto";
import { listMessages, type MailListItem } from "@/lib/mailbox";
import { connectMailbox, disconnectMailbox, composeMail } from "./actions";
import { getT } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("ფოსტა · ადმინი") };
}

const fmtDT = (d: Date, lang: "ka" | "en" = "ka") =>
  new Intl.DateTimeFormat((lang === "en" ? "en-GB" : "ka-GE"), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);

export default async function AdminMail({
  searchParams,
}: {
  searchParams: Promise<{ box?: string; ok?: string; error?: string }>;
}) {
  const t = await getT();
  const user = await requireCapability("MAIL_ACCESS");
  const { box: boxParam, ok, error } = await searchParams;
  const box = boxParam === "sent" ? "sent" : boxParam === "spam" ? "spam" : boxParam === "trash" ? "trash" : "inbox";

  const account = await db.mailAccount.findUnique({ where: { userId: user.id } });

  let messages: MailListItem[] = [];
  let listError = false;
  if (account) {
    try {
      messages = await listMessages(account.email, decrypt(account.encSecret), box);
    } catch (e) {
      console.error("mail list failed:", e);
      listError = true;
    }
  }

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  const MSG: Record<string, string> = {
    connected: t("ფოსტა დაკავშირდა — შემოსული წერილები ქვემოთაა."),
    disconnected: t("ფოსტა გაითიშა."),
    sent: t("წერილი გაიგზავნა."),
    deleted: t("წერილი წაიშალა."),
  };
  const ERR: Record<string, string> = {
    fields: t("შეიყვანეთ @gndsf.ge მისამართი და პაროლი."),
    login: t("Titan-მა შესვლა არ დაუშვა — გადაამოწმეთ პაროლი, ჩართეთ third-party access და გამორთეთ 2FA ამ ყუთზე."),
    compose: t("მიმღები, თემა და ტექსტი სავალდებულოა."),
    send: t("გაგზავნა ვერ მოხერხდა — სცადეთ ხელახლა."),
    delete: t("წერილის წაშლა ვერ მოხერხდა."),
  };

  return (
    <div>
      <PageTitle
        icon={Mail}
        subtitle={account?.email}
        action={account && (
          <form action={disconnectMailbox}>
            <button className="rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-neutral-600 hover:border-[#8B1E0F] hover:text-[#8B1E0F]">{t("გათიშვა")}</button>
          </form>
        )}
      >
        {t("ფოსტა")}
      </PageTitle>

      {ok && MSG[ok] && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">{MSG[ok]}</p>
      )}
      {error && ERR[error] && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{ERR[error]}</p>
      )}

      {!account ? (
        <div className="mt-6 max-w-md">
          <form action={connectMailbox} className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
            <h2 className="text-[16px] font-bold text-neutral-900">{t("ფოსტის დაკავშირება")}</h2>
            <p className="mt-1 text-xs text-neutral-500">
              {t("შეიყვანეთ თქვენი @gndsf.ge ყუთის მონაცემები. პაროლი ინახება დაშიფრული (AES-256) და მოწმდება Titan-თან შენახვამდე.")}
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className={label} htmlFor="m-email">{t("ელფოსტა")}</label>
                <input id="m-email" name="email" type="email" placeholder="president@gndsf.ge" required className={input} />
              </div>
              <div>
                <label className={label} htmlFor="m-pass">{t("პაროლი")}</label>
                <input id="m-pass" name="password" type="password" required className={input} />
              </div>
              <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
                {t("დაკავშირება")}
              </button>
              <p className="text-xs text-neutral-400">
                {t("Titan-ის მხარეს ამ ყუთზე ჩართული უნდა იყოს third-party access და გამორთული 2FA — სხვანაირად Titan გარე შეერთებას ბლოკავს.")}
              </p>
            </div>
          </form>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/portal/mail"
                className={`rounded px-3 py-1.5 text-sm ${box === "inbox" ? "bg-neutral-900 text-white" : "border border-neutral-300 hover:bg-neutral-50"}`}
              >
                {t("შემოსული")}
              </Link>
              <Link
                href="/portal/mail?box=sent"
                className={`rounded px-3 py-1.5 text-sm ${box === "sent" ? "bg-neutral-900 text-white" : "border border-neutral-300 hover:bg-neutral-50"}`}
              >
                {t("გაგზავნილი")}
              </Link>
              <Link
                href="/portal/mail?box=spam"
                className={`rounded px-3 py-1.5 text-sm ${box === "spam" ? "bg-neutral-900 text-white" : "border border-neutral-300 hover:bg-neutral-50"}`}
              >
                {t("სპამი")}
              </Link>
              <Link
                href="/portal/mail?box=trash"
                className={`rounded px-3 py-1.5 text-sm ${box === "trash" ? "bg-red-600 text-white border-transparent" : "text-red-600 border border-red-200 hover:bg-red-50"}`}
              >
                {t("წაშლილი")}
              </Link>
            </div>

            <ul className="mt-4 divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white shadow-sm">
              {listError && (
                <li className="px-4 py-6 text-sm text-red-700">
                  {t("ფოსტასთან დაკავშირება ვერ მოხერხდა — სცადეთ განახლება, ან გათიშეთ და ხელახლა დააკავშირეთ.")}
                </li>
              )}
              {!listError && messages.length === 0 && (
                <li className="px-4 py-6 text-sm text-neutral-500">{t("წერილები არ არის.")}</li>
              )}
              {messages.map((m) => (
                <li key={m.uid}>
                  <Link
                    href={`/portal/mail/msg/${m.uid}?box=${box}`}
                    className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-neutral-50"
                  >
                    <div className="min-w-0">
                      <div className={`truncate text-sm ${!m.seen && box === "inbox" ? "font-bold" : "font-medium"}`}>
                        {box === "inbox" ? m.from : `→ ${m.to}`}
                      </div>
                      <div className="truncate text-sm text-neutral-600">{m.subject}</div>
                    </div>
                    <div className="shrink-0 text-xs tabular-nums text-neutral-400">
                      {m.date ? fmtDT(m.date, t.lang) : ""}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <form action={composeMail} className="h-fit rounded-2xl border border-neutral-200 bg-white shadow-sm p-5">
            <h2 className="text-[16px] font-bold text-neutral-900">{t("ახალი წერილი")}</h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className={label} htmlFor="c-to">{t("მიმღები")}</label>
                <input id="c-to" name="to" type="email" required className={input} />
              </div>
              <div>
                <label className={label} htmlFor="c-subject">{t("თემა")}</label>
                <input id="c-subject" name="subject" required className={input} />
              </div>
              <div>
                <label className={label} htmlFor="c-body">{t("ტექსტი")}</label>
                <textarea id="c-body" name="body" rows={8} required className={input} />
              </div>
              <button className="w-full rounded-xl bg-[#8B1E0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#741909]">
                {t("გაგზავნა")}
              </button>
              <p className="text-xs text-neutral-400">
                {t("იგზავნება თქვენი")} {account.email}{t("-დან და აისახება Titan-ის „გაგზავნილშიც“.")}
              </p>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
