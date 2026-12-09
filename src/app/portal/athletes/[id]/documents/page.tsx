import DocPreview from "./DocPreview";
import AiCheckButton from "./AiCheckButton";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/rbac";
import { fmtDate, CATEGORY_LABELS, categoryFor } from "@/lib/labels";
import { deleteAthleteDoc, verifyAthleteDoc } from "./actions";
import { aiConfigured } from "@/lib/docai";
import DocUploader from "./DocUploader";

export const dynamic = "force-dynamic";
export const metadata = { title: "სპორტსმენის დოკუმენტები" };

const REGISTRY = ["SUPER_ADMIN", "PRESIDENT", "GENERAL_SECRETARY"];

function fmtBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export default async function AthleteDocuments({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; ai?: string }>;
}) {
  const user = await requireStaff();
  const { id } = await params;
  const { ok, ai } = await searchParams;

  const athlete = await db.athlete.findUnique({
    where: { id },
    include: {
      clubMemberships: { where: { endDate: null }, include: { club: true } },
      documents: { include: { uploadedBy: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!athlete) notFound();

  // club manager: own-club athletes only
  if (!REGISTRY.includes(user.role)) {
    const allowed =
      user.role === "CLUB_MANAGER" &&
      athlete.clubMemberships.some((m) => m.clubId === user.clubId);
    if (!allowed) redirect("/portal/athletes");
  }

  const storageReady = !!process.env.BLOB_READ_WRITE_TOKEN;
  const aiReady = aiConfigured();

  const BADGE: Record<string, { cls: string; label: string }> = {
    MATCH: { cls: "bg-green-100 text-green-800", label: "✓ ემთხვევა" },
    MISMATCH: { cls: "bg-red-100 text-red-800", label: "⚠ შეუსაბამობა" },
    UNREADABLE: { cls: "bg-neutral-100 text-neutral-600", label: "— ვერ წაიკითხა" },
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/portal/athletes/${athlete.id}`}
          aria-label="პროფილი"
          title="პროფილი"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-700 transition-colors hover:border-[#8B1E0F] hover:text-[#8B1E0F]"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </Link>
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight text-neutral-900">დოკუმენტები</h1>
          <p className="truncate text-[13px] text-neutral-500">
            {athlete.firstName} {athlete.lastName} · {athlete.gid} · {CATEGORY_LABELS[categoryFor(athlete.birthDate)]} · {athlete.clubMemberships[0]?.club.name ?? "უკლუბო"}
          </p>
        </div>
      </div>
      {ok === "uploaded" && (
        <p className="mt-4 rounded border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">
          დოკუმენტი აიტვირთა.
        </p>
      )}
      {ai === "off" && (
        <p className="mt-4 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          AI-შემოწმება გამორთულია — Vercel-ში დაამატეთ GEMINI_API_KEY.
        </p>
      )}
      {ok === "deleted" && (
        <p className="mt-4 rounded border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">
          დოკუმენტი წაიშალა.
        </p>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <ul className="h-fit divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {athlete.documents.map((d) => (
            <li key={d.id} className="px-5 py-4">
              <div className="flex items-start gap-4">
                <DocPreview id={d.id} url={d.url} name={d.name} contentType={d.contentType} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={d.url} target="_blank" className="truncate text-[15px] font-semibold text-neutral-900 hover:text-[#8B1E0F] hover:underline">
                      {d.name}
                    </a>
                    {d.verifyStatus && BADGE[d.verifyStatus] && (
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE[d.verifyStatus].cls}`}>
                        {BADGE[d.verifyStatus].label}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs tabular-nums text-neutral-500">
                    {fmtBytes(d.size)} · {fmtDate(d.createdAt)}
                    {d.uploadedBy && <> · {d.uploadedBy.name}</>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {aiReady && (
                    <form action={verifyAthleteDoc}>
                      <input type="hidden" name="id" value={d.id} />
                      <AiCheckButton docId={d.id} />
                    </form>
                  )}
                  <form action={deleteAthleteDoc}>
                    <input type="hidden" name="id" value={d.id} />
                    <button className="rounded-full border border-red-200 px-3 py-1 text-xs text-red-700 hover:bg-red-50">
                      წაშლა
                    </button>
                  </form>
                </div>
              </div>
              {d.verifyNote && (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {d.verifyNote.split("\n").map((l: string, i: number) => {
                    const kind = l.startsWith("⚠") ? "bad" : l.startsWith("✓") ? "ok" : "info";
                    const text = l.replace(/^[⚠✓–]\s*/, "");
                    const cls =
                      kind === "bad"
                        ? "border-red-200 bg-red-50 text-red-800"
                        : kind === "ok"
                          ? "border-green-200 bg-green-50 text-green-900"
                          : "border-neutral-200 bg-neutral-50 text-neutral-700";
                    return (
                      <li key={i} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[13px] leading-snug ${cls}`}>
                        <span className={`mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${kind === "bad" ? "bg-red-600" : kind === "ok" ? "bg-green-600" : "bg-neutral-400"}`}>
                          {kind === "bad" ? "!" : kind === "ok" ? "✓" : "i"}
                        </span>
                        <span>{text}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
                      ))}
                    </ul>
                  )}
                  </div>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {aiReady && (
                  <form action={verifyAthleteDoc}>
                    <input type="hidden" name="id" value={d.id} />
                    <AiCheckButton docId={d.id} />
                  </form>
                )}
                <form action={deleteAthleteDoc}>
                  <input type="hidden" name="id" value={d.id} />
                  <button className="rounded border border-red-200 px-3 py-1 text-xs text-red-700 hover:bg-red-50">
                    წაშლა
                  </button>
                </form>
              </div>
            </li>
          ))}
          {athlete.documents.length === 0 && (
            <li className="px-5 py-10 text-center"><div className="text-[15px] font-semibold text-neutral-700">დოკუმენტები ჯერ არ არის</div><p className="mt-1 text-[13px] text-neutral-500">ატვირთეთ დაბადების მოწმობა ან პირადობა. ფაილის არჩევა მარჯვნივ შეგიძლიათ.</p></li>
          )}
        </ul>

        {storageReady ? (
          <DocUploader athleteId={athlete.id} />
        ) : (
          <p className="h-fit rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-800">
            ფაილების საცავი არ არის კონფიგურირებული — Vercel-ში შექმენით Blob store
            (Storage → Create Database → Blob) და გააკეთეთ Redeploy.
          </p>
        )}
      </div>
    </div>
  );
}
