import { db } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Image as ImageIcon } from "lucide-react";
import ActionButtons from "./ActionButtons";
import { resolveStoredFile, type ResolvedDoc } from "@/lib/storage";
import { getT } from "@/lib/i18n/server";
import { clubName as clubDisplay } from "@/lib/clubName";
import BackLink from "@/components/portal/BackLink";

async function FilePreview({ file, alt }: { file: ResolvedDoc; alt: string }) {
  const t = await getT();
  if (!file) {
    return <div className="rounded-lg border border-dashed border-neutral-300 bg-white py-6 text-center text-[13px] text-neutral-400">{t("არ არის ატვირთული")}</div>;
  }
  return (
    <a href={file.url} target="_blank" rel="noreferrer noopener" className="block w-full">
      {file.isPdf ? (
        <div className="w-full h-32 bg-white border flex items-center justify-center rounded hover:bg-gray-100 transition-colors">
          <span className="font-bold text-gray-600">{t("PDF დოკუმენტის ნახვა")}</span>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={file.url} alt={alt} className="h-44 w-full rounded-lg border border-neutral-200 bg-white object-contain transition-opacity hover:opacity-90" />
      )}
    </a>
  );
}

export default async function ECardDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  await requireRole(["SUPER_ADMIN", "VICE_PRESIDENT", "PRESIDENT"]);
  
  const { id } = await params;

  const reg = await db.athleteRegistration.findUnique({
    where: { id: id },
    include: { club: true }
  });

  if (!reg) {
    return notFound();
  }

  // Documents live in a private bucket: links below expire after 10 minutes.
  const [photo, idDoc, agreement, parentId] = await Promise.all([
    resolveStoredFile(reg.profilePictureUrl),
    resolveStoredFile(reg.idDocumentUrl),
    resolveStoredFile(reg.signedAgreementUrl),
    resolveStoredFile(reg.parentIdDocumentUrl),
  ]);

  const assigned =
    reg.status === "APPROVED"
      ? await db.athlete.findFirst({
          where: { personalNumber: reg.personalNumber },
          select: { id: true, gid: true },
        })
      : null;

  const STATUS: Record<string, { label: string; cls: string }> = {
    PENDING: { label: t("განსახილველი"), cls: "bg-amber-100 text-amber-800" },
    APPROVED: { label: t("მინიჭებული"), cls: "bg-green-100 text-green-800" },
    REJECTED: { label: t("უარყოფილი"), cls: "bg-red-100 text-red-800" },
  };
  const st = STATUS[reg.status] ?? STATUS.PENDING;
  const rows: [string, string][] = [
    [t("დაბადების თარიღი"), reg.birthDate.toLocaleDateString((t.lang === "en" ? "en-GB" : "ka-GE"), { day: "numeric", month: "long", year: "numeric" })],
    [t("სქესი"), reg.gender === "MALE" ? t("მამრობითი") : t("მდედრობითი")],
    [t("პირადი ნომერი"), reg.personalNumber],
    [t("ელფოსტა"), reg.email],
    [t("ტელეფონი"), reg.phone || "—"],
    [t("კლუბი"), clubDisplay(reg.club) || "—"],
    ...(reg.isParentConsentRequired ? ([[t("მშობელი"), reg.parentName || "—"]] as [string, string][]) : []),
  ];
  const fileCard = "rounded-xl border border-neutral-200 bg-neutral-50 p-3";
  const fileTitle = "mb-2 flex items-center gap-2 text-[13px] font-semibold text-neutral-700";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <BackLink href="/portal/e-cards" label="E-Card განაცხადები" />
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/portal/e-cards"
          aria-label={t("უკან")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-700 transition hover:border-[#8B1E0F] hover:text-[#8B1E0F]"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[24px] font-bold leading-tight text-neutral-900">
            {reg.firstName} {reg.lastName}
          </h1>
          <p className="text-[13px] text-neutral-500">{t("E-Card განაცხადი ·")} {reg.createdAt.toLocaleDateString((t.lang === "en" ? "en-GB" : "ka-GE"), { day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-[12px] font-bold ${st.cls}`}>{st.label}</span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="space-y-5">
          <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <div className="flex items-center gap-4 p-5">
              <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-100 text-2xl font-bold text-neutral-400">
                {photo && !photo.isPdf ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo.url} alt="" className="h-full w-full object-cover object-top" />
                ) : (
                  reg.firstName.charAt(0)
                )}
              </span>
              <div className="min-w-0">
                <div className="text-[18px] font-bold text-neutral-900">{reg.firstName} {reg.lastName}</div>
                {(reg.firstNameEn || reg.lastNameEn) && (
                  <div className="text-[14px] text-neutral-500">{reg.firstNameEn} {reg.lastNameEn}</div>
                )}
                {reg.isParentConsentRequired && (
                  <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{t("არასრულწლოვანი")}</span>
                )}
              </div>
            </div>
            <dl className="divide-y divide-neutral-100 border-t border-neutral-100 text-[14px]">
              {rows.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 px-5 py-2.5">
                  <dt className="text-neutral-500">{k}</dt>
                  <dd className="text-right font-medium text-neutral-900">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-[15px] font-bold text-neutral-900">{t("ატვირთული ფაილები")}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className={fileCard}>
                <span className={fileTitle}><ImageIcon className="h-4 w-4" /> {t("ფოტოსურათი")}</span>
                <FilePreview file={photo} alt="Profile" />
              </div>
              <div className={fileCard}>
                <span className={fileTitle}><ImageIcon className="h-4 w-4" /> {t("პირადობა / დაბადების მოწმობა")}</span>
                <FilePreview file={idDoc} alt="ID Document" />
              </div>
              <div className={fileCard}>
                <span className={fileTitle}><ImageIcon className="h-4 w-4" /> {t("ხელმოწერილი წესდება")}</span>
                <FilePreview file={agreement} alt="Signed Agreement" />
              </div>
              {reg.isParentConsentRequired && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3">
                  <span className={fileTitle}><ImageIcon className="h-4 w-4" /> {t("მშობლის პირადობა")}</span>
                  <FilePreview file={parentId} alt="Parent ID Document" />
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4">
          {reg.status === "PENDING" && <ActionButtons id={reg.id} />}
          {reg.status === "APPROVED" && (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
              <div className="text-[13px] font-semibold text-green-800">{t("E-Card მინიჭებულია")}</div>
              {assigned ? (
                <>
                  <div className="mt-1 font-mono text-[26px] font-black text-green-900">{assigned.gid}</div>
                  <Link href={`/portal/athletes/${assigned.id}`} className="mt-3 inline-flex rounded-full bg-green-700 px-4 py-2 text-[13px] font-bold text-white hover:bg-green-800">
                    {t("ათლეტის გვერდი →")}
                  </Link>
                </>
              ) : (
                <p className="mt-1 text-[13px] text-green-900">{t("განაცხადი დამტკიცებულია.")}</p>
              )}
            </div>
          )}
          {reg.status === "REJECTED" && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-[14px] text-red-800">{t("განაცხადი უარყოფილია.")}</div>
          )}
        </aside>
      </div>
    </div>
  );
}
