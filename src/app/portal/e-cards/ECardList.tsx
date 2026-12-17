import Link from "next/link";
import { ChevronRight, Trash2 } from "lucide-react";
import ConfirmButton from "@/components/portal/ConfirmButton";
import { deleteRegistration } from "./actions";
import { getT } from "@/lib/i18n/server";

export type ECardRow = {
  id: string;
  status: string;
  name: string;
  email: string;
  personalNumber: string;
  minor: boolean;
  club: string | null;
  createdAt: string;
  photoUrl: string | null;
  gid: string | null;
  athleteId: string | null;
};

const fmt = (iso: string, lang: "ka" | "en" = "ka") =>
  new Date(iso).toLocaleDateString((lang === "en" ? "en-GB" : "ka-GE"), { day: "numeric", month: "long", year: "numeric" });

const EMPTY: Record<string, string> = {
  PENDING: "ახალი განაცხადი არ არის — ყველაფერი განხილულია.",
  APPROVED: "მინიჭებული E-Card ჯერ არ არის.",
  REJECTED: "უარყოფილი განაცხადი არ არის.",
};

export default async function ECardList({ rows, tab }: { rows: ECardRow[]; tab: string }) {
  const t = await getT();
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center text-[14px] text-neutral-500 shadow-sm">
        {t(EMPTY[tab])}
      </div>
    );
  }
  return (
    <ul className="divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center pr-2 transition-colors hover:bg-neutral-50">
          <Link href={`/portal/e-cards/${r.id}`} className="flex min-w-0 flex-1 items-center gap-4 py-3 pl-4 pr-2">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-100 text-[15px] font-bold text-neutral-500">
              {r.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.photoUrl} alt="" className="h-full w-full object-cover object-top" />
              ) : (
                r.name.trim().charAt(0)
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="truncate text-[15px] font-semibold text-neutral-900">{r.name}</span>
                {r.minor && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{t("არასრულწლოვანი")}</span>
                )}
                {r.gid && (
                  <span className="rounded-full bg-green-50 px-2 py-0.5 font-mono text-[11px] font-bold text-green-800">{r.gid}</span>
                )}
              </span>
              <span className="block truncate text-[12.5px] text-neutral-500">
                {[r.club, r.personalNumber, r.email].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="hidden shrink-0 text-[12px] text-neutral-400 sm:block">{fmt(r.createdAt, t.lang)}</span>
            <ChevronRight size={18} className="shrink-0 text-neutral-300" />
          </Link>
          <form action={deleteRegistration}>
            <input type="hidden" name="id" value={r.id} />
            <ConfirmButton
              message={t("წავშალო ეს განაცხადი? თუ ათლეტი უკვე შექმნილია, ის დარჩება.")}
              title={t("წაშლა")}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 size={16} />
            </ConfirmButton>
          </form>
        </li>
      ))}
    </ul>
  );
}
