import Link from "next/link";
import FadeImg from "@/components/FadeImg";
import { db } from "@/lib/db";
import { requireUser, clubScope, can } from "@/lib/rbac";
import { CATEGORY_LABELS, categoryFor, fmtDate } from "@/lib/labels";
import DeleteAthleteCardButton from "./DeleteAthleteCardButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "ათლეტები · ადმინი" };

const STATUS_TABS = [
  { key: "", label: "ყველა" },
  { key: "PENDING", label: "განხილვაში" },
  { key: "REJECTED", label: "დაბრუნებული" },
  { key: "APPROVED", label: "დამტკიცებული" },
] as const;

const STATUS_BADGE: Record<string, { text: string; cls: string }> = {
  PENDING: { text: "განხილვაში", cls: "bg-amber-100 text-amber-800" },
  REJECTED: { text: "დაბრუნდა", cls: "bg-red-100 text-red-800" },
};

const ERRORS: Record<string, string> = {
  club: "აირჩიეთ კლუბი.",
  contact: "არასრულწლოვნისთვის საჭიროა მშობლის სახელი და ელფოსტა, სრულწლოვნისთვის — ათლეტის ელფოსტა.",
  exists: "ამ პირადი ნომრით ათლეტი უკვე რეგისტრირებულია",
  fields: "შეავსეთ ყველა სავალდებულო ველი.",
};

export default async function AdminAthletes({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; gid?: string; status?: string }>;
}) {
  const user = await requireUser();
  const scope = clubScope(user);
  const { error, gid: existingGid, status: statusParam } = await searchParams;
  const status = ["PENDING", "REJECTED", "APPROVED"].includes(statusParam ?? "") ? statusParam : "";
  const canCreateAny = can(user, "ATHLETE_MANAGE_ALL");
  const canCreateOwnClub = can(user, "ATHLETE_MANAGE_OWN_CLUB");
  const canCreate = canCreateAny || canCreateOwnClub;
  const ownClub = scope && canCreateOwnClub
    ? await db.club.findUnique({ where: { id: scope.clubId } })
    : null;

  const [athletes, clubs] = await Promise.all([
    db.athlete.findMany({
      where: {
        isActive: true,
        ...(status ? { status: status as "PENDING" | "REJECTED" | "APPROVED" } : {}),
        ...(scope
          ? { clubMemberships: { some: { clubId: scope.clubId, endDate: null } } }
          : {}),
      },
      include: {
        clubMemberships: { where: { endDate: null }, include: { club: true } },
      },
      orderBy: [{ status: "desc" }, { gid: "asc" }],
    }),
    db.club.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);

  const input =
    "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
  const label = "text-xs uppercase tracking-wider text-neutral-500";

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[24px] font-bold leading-tight text-neutral-900">ათლეტები</h1>
        {canCreate && (
          <Link href="/portal/athletes/new" className="inline-flex h-11 items-center rounded-xl bg-[#8B1E0F] px-5 text-[14px] font-bold text-white hover:bg-[#741909]">
            + ახალი ათლეტი
          </Link>
        )}
      </div>
      {scope && (
        <p className="mt-1 text-sm text-neutral-500">
          თქვენ ხედავთ და არეგისტრირებთ მხოლოდ თქვენი კლუბის ათლეტებს. ახალი ათლეტი ჯერ ფედერაციის დამტკიცებას გადის.
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {ERRORS[error] ?? ERRORS.fields}
          {error === "exists" && existingGid ? ` (${existingGid}). თუ სხვა კლუბშია, გამოიყენეთ ტრანსფერი.` : ""}
        </p>
      )}

      <nav className="mt-5 flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key ? `/portal/athletes?status=${t.key}` : "/portal/athletes"}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              status === t.key ? "bg-[#8B1E0F] text-white" : "border border-neutral-300 bg-white text-neutral-600 hover:border-[#8B1E0F] hover:text-[#8B1E0F]"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <ul className="mt-5 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
        {athletes.map((a) => (
          <li key={a.id} className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-neutral-50 sm:gap-4 sm:px-4">
            <Link href={`/portal/athletes/${a.id}`} aria-label={`${a.firstName} ${a.lastName}`} className="absolute inset-0" />
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-neutral-100">
              {a.photoUrl ? (
                <FadeImg fill src={a.photoUrl} alt="" loading="lazy" className="object-cover object-top" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[15px] font-bold text-neutral-400">
                  {(a.firstName[0] ?? "") + (a.lastName[0] ?? "")}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-bold text-neutral-900">{a.firstName} {a.lastName}</div>
              <div className="truncate text-[13px] text-neutral-500">
                {CATEGORY_LABELS[categoryFor(a.birthDate)]} · {a.clubMemberships[0]?.club.name ?? "—"}
              </div>
            </div>
            {STATUS_BADGE[a.status] && (
              <span className={`hidden shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold sm:inline ${STATUS_BADGE[a.status].cls}`}>
                {STATUS_BADGE[a.status].text}
              </span>
            )}
            <span className="shrink-0 rounded bg-neutral-100 px-2 py-1 font-mono text-[11px] font-bold tracking-wider text-neutral-600">{a.gid}</span>
            {can(user, "ATHLETE_DELETE") && (
              <div className="relative z-10 shrink-0">
                <DeleteAthleteCardButton athleteId={a.id} />
              </div>
            )}
          </li>
        ))}
        {athletes.length === 0 && (
          <li className="py-12 text-center text-neutral-500">ათლეტები არ მოიძებნა.</li>
        )}
      </ul>
      <p className="mt-4 text-xs text-neutral-400">
        სულ: <span className="tabular-nums">{athletes.length}</span> ·{" "}
        {fmtDate(new Date())}
      </p>
    </div>
  );
}
