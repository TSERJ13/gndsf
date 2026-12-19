import DocPreview from "./DocPreview";
import AiCheckButton from "./AiCheckButton";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff, can } from "@/lib/rbac";
import { fmtDate, CATEGORY_LABELS, categoryFor } from "@/lib/labels";
import { deleteAthleteDoc, verifyAthleteDoc } from "./actions";
import { aiConfigured } from "@/lib/docai";
import DocUploader from "./DocUploader";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";
import BackLink from "@/components/portal/BackLink";
import ConfirmButton from "@/components/portal/ConfirmButton";
import { AlertTriangle, CheckCircle2, ChevronDown, FileText, Info, Trash2, XCircle } from "lucide-react";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getT();
  return { title: t("სპორტსმენის დოკუმენტები") };
}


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
  const t = await getT();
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
  if (!can(user, "ATHLETE_MANAGE_ALL")) {
    const allowed =
      user.role === "CLUB_MANAGER" &&
      athlete.clubMemberships.some((m) => m.clubId === user.clubId);
    if (!allowed) redirect("/portal/athletes");
  }

  const storageReady = !!process.env.BLOB_READ_WRITE_TOKEN;
  const aiReady = aiConfigured() && can(user, "ATHLETE_MANAGE_ALL");

  const BADGE: Record<string, { cls: string; label: string; Icon: typeof CheckCircle2 }> = {
    MATCH: { cls: "bg-green-50 text-green-700", label: t("ემთხვევა"), Icon: CheckCircle2 },
    MISMATCH: { cls: "bg-red-50 text-red-700", label: t("შეუსაბამობა"), Icon: AlertTriangle },
    UNREADABLE: { cls: "bg-neutral-100 text-neutral-600", label: t("ვერ წაიკითხა"), Icon: XCircle },
  };

  return (
    <div>
      <BackLink href={`/portal/athletes/${id}`} label="ათლეტის პროფილი" />
      <div className="mt-1">
        <h1 className="text-[22px] font-bold leading-tight text-neutral-900">{t("დოკუმენტები")}</h1>
        <p className="mt-0.5 text-[13px] text-neutral-500">
          {athlete.firstName} {athlete.lastName} · {athlete.gid}
          <span className="hidden sm:inline"> · {t(CATEGORY_LABELS[categoryFor(athlete.birthDate)])} · {clubDisplay(athlete.clubMemberships[0]?.club) ?? t("უკლუბო")}</span>
        </p>
      </div>
      {ok === "uploaded" && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {t("დოკუმენტი აიტვირთა.")}
        </p>
      )}
      {ai === "off" && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          {t("AI-შემოწმება გამორთულია — Vercel-ში დაამატეთ GEMINI_API_KEY.")}
        </p>
      )}
      {ok === "deleted" && (
        <p className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {t("დოკუმენტი წაიშალა.")}
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <ul className="h-fit divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          {athlete.documents.map((d) => {
            const lines = (d.verifyNote ?? "").split("\n").filter(Boolean).map((l: string) => ({
              kind: l.startsWith("⚠") ? "bad" : l.startsWith("✓") ? "ok" : "info",
              text: l.replace(/^[⚠✓–]\s*/, ""),
            }));
            const okN = lines.filter((l) => l.kind === "ok").length;
            const badN = lines.filter((l) => l.kind === "bad").length;
            const badge = d.verifyStatus ? BADGE[d.verifyStatus] : undefined;
            return (
              <li key={d.id} className="p-4">
                <div className="flex items-start gap-3">
                  <DocPreview id={d.id} url={d.url} name={d.name} contentType={d.contentType} />
                  <div className="min-w-0 flex-1">
                    <a href={d.url} target="_blank" className="block truncate text-[15px] font-semibold text-neutral-900 hover:text-[#8B1E0F]">
                      {d.name}
                    </a>
                    <div className="mt-0.5 truncate text-xs tabular-nums text-neutral-500">
                      {fmtBytes(d.size)} · {fmtDate(d.createdAt, t.lang)}
                      {d.uploadedBy && <> · {d.uploadedBy.name}</>}
                    </div>
                    {badge && (
                      <span className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${badge.cls}`}>
                        <badge.Icon size={13} />
                        {badge.label}
                      </span>
                    )}
                  </div>
                  <form action={deleteAthleteDoc} className="shrink-0">
                    <input type="hidden" name="id" value={d.id} />
                    <ConfirmButton
                      message={t("დოკუმენტი წაიშალოს?")}
                      title={t("წაშლა")}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={17} />
                    </ConfirmButton>
                  </form>
                </div>

                {lines.length > 0 && (
                  <details open={badN > 0} className="group mt-3 rounded-xl border border-neutral-200">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[13px] [&::-webkit-details-marker]:hidden">
                      <span className="font-semibold text-neutral-800">{t("შემოწმების შედეგი")}</span>
                      <span className="text-neutral-500">
                        {okN}/{lines.filter((l) => l.kind !== "info").length} {t("ემთხვევა")}
                      </span>
                      <ChevronDown size={16} className="ml-auto text-neutral-400 transition-transform group-open:rotate-180" />
                    </summary>
                    <ul className="divide-y divide-neutral-100 border-t border-neutral-100">
                      {lines.map((l, i) => (
                        <li key={i} className="flex items-start gap-2 px-3 py-2 text-[13px] leading-snug text-neutral-700">
                          {l.kind === "bad" ? (
                            <AlertTriangle size={15} className="mt-px shrink-0 text-red-600" />
                          ) : l.kind === "ok" ? (
                            <CheckCircle2 size={15} className="mt-px shrink-0 text-green-600" />
                          ) : (
                            <Info size={15} className="mt-px shrink-0 text-neutral-400" />
                          )}
                          <span className={l.kind === "bad" ? "text-red-800" : ""}>{l.text}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {aiReady && (
                  <form action={verifyAthleteDoc} className="mt-3">
                    <input type="hidden" name="id" value={d.id} />
                    <AiCheckButton docId={d.id} again={lines.length > 0} />
                  </form>
                )}
              </li>
            );
          })}
          {athlete.documents.length === 0 && (
            <li className="px-5 py-10 text-center"><FileText size={28} className="mx-auto mb-2 text-neutral-300" /><div className="text-[15px] font-semibold text-neutral-700">{t("დოკუმენტები ჯერ არ არის")}</div><p className="mt-1 text-[13px] text-neutral-500">{t("ატვირთეთ დაბადების მოწმობა ან პირადობა.")}</p></li>
          )}
        </ul>

        {storageReady ? (
          <div className="order-first lg:order-none"><DocUploader athleteId={athlete.id} /></div>
        ) : (
          <p className="order-first h-fit rounded-lg border border-amber-300 lg:order-none bg-amber-50 p-4 text-xs text-amber-800">
            {t("ფაილების საცავი არ არის კონფიგურირებული — Vercel-ში შექმენით Blob store (Storage → Create Database → Blob) და გააკეთეთ Redeploy.")}
          </p>
        )}
      </div>
    </div>
  );
}
