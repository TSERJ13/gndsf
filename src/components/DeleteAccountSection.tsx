import Link from "next/link";
import { deleteOwnAccount } from "@/app/portal/settings/actions";

const ERRORS: Record<string, string> = {
  wrong: "პაროლი არასწორია.",
  confirm: "დასადასტურებლად მონიშნეთ ველი.",
  "last-admin": "ბოლო ადმინისტრატორის ანგარიშის წაშლა შეუძლებელია. ჯერ დანიშნეთ სხვა ადმინისტრატორი.",
};

// In-app account deletion (required by App Store guideline 5.1.1(v)).
// `tone` only switches colours: the cabinet is dark, the portal is light.
export default function DeleteAccountSection({
  error,
  tone = "light",
  isAthlete = false,
}: {
  error?: string;
  tone?: "light" | "dark";
  isAthlete?: boolean;
}) {
  const dark = tone === "dark";
  const box = dark ? "border-line bg-coal text-white" : "border-neutral-200 bg-white text-neutral-900";
  const muted = dark ? "text-smoke" : "text-neutral-500";
  const input = dark
    ? "mt-1 w-full rounded-lg border border-line bg-transparent px-4 py-2.5 text-sm outline-none focus:border-red-500"
    : "mt-1 w-full rounded border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-red-600";

  return (
    <section id="delete-account" className="mt-10 max-w-md">
      <details open={!!error} className={`rounded-lg border p-5 ${box}`}>
        <summary className="cursor-pointer font-semibold text-red-600">ანგარიშის წაშლა</summary>
        <p className={`mt-3 text-sm ${muted}`}>
          წაიშლება თქვენი ანგარიში (ელფოსტა, პაროლი, შეტყობინებების იდენტიფიკატორები)
          {isAthlete
            ? ", ასევე საკონტაქტო მონაცემები, პირადი ნომერი, მშობლის მონაცემები, ფოტო და ატვირთული დოკუმენტები"
            : ""}
          . ეს მოქმედება შეუქცევადია.{" "}
          {isAthlete && "სპორტული შედეგები და რეიტინგი ფედერაციის ოფიციალური ისტორიის ნაწილია და შენარჩუნდება. "}
          დეტალები: <Link className="underline" href="/privacy">კონფიდენციალურობის პოლიტიკა</Link>.
        </p>
        {error && <p className="mt-3 text-sm text-red-600">{ERRORS[error] ?? "წაშლა ვერ მოხერხდა."}</p>}
        <form action={deleteOwnAccount} className="mt-4 space-y-4">
          <div>
            <label className={`text-xs uppercase tracking-wider ${muted}`} htmlFor="del-password">პაროლი</label>
            <input id="del-password" name="password" type="password" required autoComplete="current-password" className={input} />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="confirm" value="yes" required className="mt-1" />
            <span>ვადასტურებ, რომ მინდა ანგარიშის სამუდამოდ წაშლა.</span>
          </label>
          <button className="rounded-full bg-red-600 px-6 py-2.5 text-[15px] font-bold text-white hover:bg-red-700">
            ანგარიშის წაშლა
          </button>
        </form>
      </details>
    </section>
  );
}
