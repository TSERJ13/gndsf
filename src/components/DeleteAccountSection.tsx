import Link from "next/link";
import { ChevronDown, Trash2 } from "lucide-react";
import { deleteOwnAccount } from "@/app/portal/settings/actions";
import { getT } from "@/lib/i18n/server";

const ERRORS: Record<string, string> = {
  wrong: "პაროლი არასწორია.",
  confirm: "დასადასტურებლად მონიშნეთ ველი.",
  "last-admin": "ბოლო ადმინისტრატორის ანგარიშის წაშლა შეუძლებელია. ჯერ დანიშნეთ სხვა ადმინისტრატორი.",
};

// In-app account deletion (required by App Store guideline 5.1.1(v)).
// `tone` only switches colours: the cabinet is dark, the portal is light.
export default async function DeleteAccountSection({
  error,
  tone = "light",
  isAthlete = false,
  backTo,
  defaultOpen = false,
}: {
  error?: string;
  tone?: "light" | "dark";
  isAthlete?: boolean;
  backTo?: string;
  defaultOpen?: boolean;
}) {
  const t = await getT();
  const dark = tone === "dark";
  const box = dark ? "border-line bg-coal text-white" : "border-neutral-200 bg-white text-neutral-900";
  const muted = dark ? "text-smoke" : "text-neutral-500";
  const input = dark
    ? "mt-1 w-full rounded-lg border border-line bg-transparent px-4 py-2.5 text-sm outline-none focus:border-red-500"
    : "mt-1 h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-sm outline-none focus:border-red-600 focus:bg-white";

  return (
    <section id="delete-account" className={dark ? "mt-10 max-w-md" : "mt-8"}>
      <details open={!!error || defaultOpen} className={dark ? `rounded-lg border p-5 ${box}` : "group rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm"}>
        {dark ? (
          <summary className="cursor-pointer font-semibold text-red-600">{t("ანგარიშის წაშლა")}</summary>
        ) : (
          <summary className="-m-4 flex cursor-pointer list-none items-center gap-3 p-4 select-none [&::-webkit-details-marker]:hidden">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><Trash2 size={18} /></span>
            <span className="min-w-0 flex-1 text-[15px] font-bold text-red-600">{t("ანგარიშის წაშლა")}</span>
            <ChevronDown size={18} className="shrink-0 text-neutral-400 transition-transform group-open:rotate-180" />
          </summary>
        )}
        <p className={`mt-3 text-sm ${muted}`}>
          {t("წაიშლება თქვენი ანგარიში (ელფოსტა, პაროლი, შეტყობინებების იდენტიფიკატორები)")}
          {isAthlete
            ? t(", ასევე საკონტაქტო მონაცემები, პირადი ნომერი, მშობლის მონაცემები, ფოტო და ატვირთული დოკუმენტები")
            : ""}
          {t(". ეს მოქმედება შეუქცევადია.")}{" "}
          {isAthlete && t("სპორტული შედეგები და რეიტინგი ფედერაციის ოფიციალური ისტორიის ნაწილია და შენარჩუნდება. ")}
          {t("დეტალები:")}{" "}<Link className="underline" href="/privacy">{t("კონფიდენციალურობის პოლიტიკა")}</Link>.
        </p>
        {error && <p className="mt-3 text-sm text-red-600">{ERRORS[error] ? t(ERRORS[error]) : t("წაშლა ვერ მოხერხდა.")}</p>}
        <form action={deleteOwnAccount} className="mt-4 space-y-4">
          {backTo && <input type="hidden" name="back" value={backTo} />}
          <div>
            <label className={dark ? `text-xs uppercase tracking-wider ${muted}` : "text-[12.5px] font-semibold text-neutral-500"} htmlFor="del-password">{t("პაროლი")}</label>
            <input id="del-password" name="password" type="password" required autoComplete="current-password" className={input} />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
            <span>{t("ვადასტურებ, რომ მინდა ანგარიშის სამუდამოდ წაშლა.")}</span>
          </label>
          <button className={dark ? "rounded-full bg-red-600 px-6 py-2.5 text-[15px] font-bold text-white hover:bg-red-700" : "h-11 rounded-xl bg-red-600 px-5 text-[14px] font-bold text-white hover:bg-red-700"}>
            {t("ანგარიშის წაშლა")}
          </button>
        </form>
      </details>
    </section>
  );
}
