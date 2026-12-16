import PhotoInput from "@/components/PhotoInput";
import Link from "next/link";
import type { Athlete } from "@prisma/client";
import { fmtDate } from "@/lib/labels";
import { isMinor } from "@/lib/athleteRegistration";
import {
  approveAthleteAction,
  returnAthleteAction,
  updatePendingAthlete,
  sendInviteAction,
  uploadAthletePhotoAction,
} from "../actions";
import { getT } from "@/lib/i18n/server";

const MESSAGES: Record<string, { text: string; ok: boolean }> = {
  "created=pending": { text: "განაცხადი გაიგზავნა ფედერაციაში. ახლა ატვირთეთ დაბადების მოწმობა ან პირადობა (დოკუმენტები).", ok: true },
  "created=approved": { text: "ათლეტი დარეგისტრირდა და დამტკიცდა.", ok: true },
  "approved=sent": { text: "დამტკიცდა. ათლეტს/მშობელს გაეგზავნა კაბინეტის მოსაწვევი E-CARD-ით.", ok: true },
  "approved=no-email": { text: "დამტკიცდა, მაგრამ ელფოსტა არ არის მითითებული — მოსაწვევი ვერ გაიგზავნა.", ok: false },
  "approved=email-taken": { text: "დამტკიცდა, მაგრამ ეს ელფოსტა სხვა ანგარიშს ეკუთვნის — მიუთითეთ სხვა და გაგზავნეთ მოსაწვევი.", ok: false },
  "approved=mail-off": { text: "დამტკიცდა, მაგრამ საიტის ფოსტა არ არის დაყენებული (RESEND_API_KEY) — მოსაწვევი ვერ გაიგზავნა.", ok: false },
  "invite=mail-off": { text: "საიტის ფოსტა არ არის დაყენებული — მოსაწვევი ვერ გაიგზავნა.", ok: false },
  "returned=1": { text: "განაცხადი დაუბრუნდა კლუბს კომენტარით.", ok: true },
  "saved=1": { text: "შესწორებული განაცხადი გაიგზავნა ფედერაციაში.", ok: true },
  "invite=sent": { text: "მოსაწვევი გაიგზავნა.", ok: true },
  "invite=no-email": { text: "ელფოსტა არ არის მითითებული.", ok: false },
  "invite=email-taken": { text: "ეს ელფოსტა სხვა ანგარიშს ეკუთვნის.", ok: false },
  "photo=ok": { text: "ფოტო განახლდა.", ok: true },
  "photo=bad": { text: "ფოტო ვერ აიტვირთა — აირჩიეთ სურათის ფაილი.", ok: false },
  "error=note": { text: "დაბრუნებისას კომენტარი სავალდებულოა.", ok: false },
  "error=contact": { text: "არასრულწლოვნისთვის საჭიროა მშობლის სახელი და ელფოსტა, სრულწლოვნისთვის — ათლეტის ელფოსტა.", ok: false },
  "error=exists": { text: "ამ პირადი ნომრით სხვა ათლეტი უკვე რეგისტრირებულია.", ok: false },
  "error=fields": { text: "შეავსეთ ყველა სავალდებულო ველი.", ok: false },
};

const input =
  "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#8B1E0F]";
const label = "text-xs uppercase tracking-wider text-neutral-500";

export default async function RegistrationPanel({
  athlete,
  params,
  canApprove,
  canEditPending,
  canInvite,
  hasAccount,
}: {
  athlete: Athlete;
  params: Record<string, string | undefined>;
  canApprove: boolean;
  canEditPending: boolean;
  canInvite: boolean;
  hasAccount: boolean;
}) {
  const t = await getT();
  const msgKey = Object.entries(params).map(([k, v]) => `${k}=${v}`).find((k) => MESSAGES[k]);
  const msg = msgKey ? { ...MESSAGES[msgKey], text: t(MESSAGES[msgKey].text) } : null;
  const minor = isMinor(athlete.birthDate);
  const iso = athlete.birthDate.toISOString().slice(0, 10);

  return (
    <div className="space-y-3">
      {msg && (
        <p className={`rounded border px-3 py-2 text-sm ${msg.ok ? "border-green-300 bg-green-50 text-green-800" : "border-red-300 bg-red-50 text-red-800"}`}>
          {msg.text}
        </p>
      )}

      {athlete.status !== "APPROVED" && (
        <div className={`rounded-xl border p-5 ${athlete.status === "PENDING" ? "border-amber-300 bg-amber-50" : "border-red-300 bg-red-50"}`}>
          <div className="font-semibold">
            {athlete.status === "PENDING"
              ? canApprove
                ? t("განაცხადი ელოდება თქვენს გადაწყვეტილებას")
                : t("განაცხადი ფედერაციის განხილვაშია")
              : t("განაცხადი დაბრუნდა შესასწორებლად")}
          </div>
          {athlete.status === "REJECTED" && athlete.reviewNote && (
            <p className="mt-1 text-sm">{t("კომენტარი:")} {athlete.reviewNote}</p>
          )}
          {athlete.status === "PENDING" && !canApprove && (
            <ol className="mt-3 space-y-1.5 text-[14px] text-neutral-700">
              <li className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-600 text-[11px] font-bold text-white">✓</span>{t("განაცხადი გაიგზავნა")}</li>
              <li className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[11px] font-bold text-white">2</span>{t("ატვირთეთ დაბადების მოწმობა ან პირადობა")}</li>
              <li className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-neutral-300 text-[11px] font-bold text-white">3</span>{t("ფედერაცია განიხილავს")}</li>
            </ol>
          )}
          {canApprove ? (
            <div className="mt-4 space-y-3">
              <form action={approveAthleteAction}>
                <input type="hidden" name="id" value={athlete.id} />
                <button className="w-full rounded-xl bg-green-700 py-3 text-[15px] font-bold text-white shadow-sm transition hover:bg-green-800">
                  {t("დამტკიცება და E-Card-ის მინიჭება")}
                </button>
                <p className="mt-1.5 text-center text-[12px] text-neutral-500">{t("მიენიჭება GID და გაიგზავნება კაბინეტის მოსაწვევი.")}</p>
              </form>
              <Link
                href={`/portal/athletes/${athlete.id}/documents`}
                className="flex w-full items-center justify-center rounded-xl border border-neutral-300 bg-white py-2.5 text-[14px] font-semibold text-neutral-800 transition hover:border-[#8B1E0F] hover:text-[#8B1E0F]"
              >
                {t("დოკუმენტების ნახვა")}
              </Link>
              <details className="rounded-xl border border-red-200 bg-white">
                <summary className="cursor-pointer list-none px-4 py-2.5 text-center text-[14px] font-semibold text-red-700 [&::-webkit-details-marker]:hidden">
                  {t("დაბრუნება კლუბისთვის")}
                </summary>
                <form action={returnAthleteAction} className="space-y-2 border-t border-red-100 p-3">
                  <input type="hidden" name="id" value={athlete.id} />
                  <textarea name="note" rows={3} required placeholder={t("რა უნდა შეასწოროს კლუბმა")} className={input} />
                  <button className="w-full rounded-lg bg-red-700 py-2 text-sm font-semibold text-white hover:bg-red-800">{t("გაგზავნა")}</button>
                </form>
              </details>
            </div>
          ) : (
            <Link
              href={`/portal/athletes/${athlete.id}/documents`}
              className="mt-3 inline-flex items-center rounded-lg bg-[#8B1E0F] px-5 py-2 text-[14px] font-bold text-white hover:bg-[#741909]"
            >
              {t("დოკუმენტების ატვირთვა")}
            </Link>
          )}
        </div>
      )}

      {athlete.status !== "APPROVED" && canEditPending && (
        <details className="rounded-xl border border-neutral-200 bg-white p-5" open={!!params.error}>
        <summary className="cursor-pointer font-semibold">{t("განაცხადის ჩასწორება")}</summary>
        <form action={updatePendingAthlete}>
          <input type="hidden" name="id" value={athlete.id} />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div><label className={label}>{t("სახელი *")}</label><input name="firstName" defaultValue={athlete.firstName} required className={input} /></div>
            <div><label className={label}>{t("გვარი *")}</label><input name="lastName" defaultValue={athlete.lastName} required className={input} /></div>
            <div><label className={label}>{t("სახელი (ENG)")}</label><input name="firstNameEn" defaultValue={athlete.firstNameEn ?? ""} className={input} /></div>
            <div><label className={label}>{t("გვარი (ENG)")}</label><input name="lastNameEn" defaultValue={athlete.lastNameEn ?? ""} className={input} /></div>
            <div><label className={label}>{t("დაბადების თარიღი *")}</label><input name="birthDate" type="date" defaultValue={iso} required className={input} /></div>
            <div><label className={label}>{t("პირადი ნომერი *")}</label><input name="personalNumber" defaultValue={athlete.personalNumber ?? ""} required className={input} /></div>
            <div><label className={label}>{t("ელფოსტა")} {minor ? "" : "*"}</label><input name="email" type="email" defaultValue={athlete.email ?? ""} className={input} /></div>
            <div><label className={label}>{t("ტელეფონი")}</label><input name="phone" defaultValue={athlete.phone ?? ""} className={input} /></div>
            <div><label className={label}>{t("მშობელი")} {minor ? "*" : ""}</label><input name="parentName" defaultValue={athlete.parentName ?? ""} className={input} /></div>
            <div><label className={label}>{t("მშობლის ელფოსტა")} {minor ? "*" : ""}</label><input name="parentEmail" type="email" defaultValue={athlete.parentEmail ?? ""} className={input} /></div>
            <div><label className={label}>{t("მშობლის ტელეფონი")}</label><input name="parentPhone" defaultValue={athlete.parentPhone ?? ""} className={input} /></div>
            <div><label className={label}>{t("ახალი ფოტო")}</label><PhotoInput /></div>
          </div>
          <button className="mt-4 w-full rounded bg-neutral-900 py-2 text-sm font-medium text-white hover:bg-neutral-700">
            {t("შენახვა და ფედერაციაში გაგზავნა")}
          </button>
        </form>
        </details>
      )}

      {athlete.status === "APPROVED" && canEditPending && (
        <form action={uploadAthletePhotoAction} className="flex flex-wrap items-end gap-3 rounded-xl border border-neutral-200 bg-white p-5">
          <input type="hidden" name="id" value={athlete.id} />
          <div className="flex-1">
            <div className="font-semibold">{t("ფოტო")}</div>
            <p className="text-xs text-neutral-500">{t("ავტომატურად შემცირდება საშუალო ზომამდე.")}</p>
            <PhotoInput />
          </div>
          <button className="rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700">
            {athlete.photoUrl ? t("ფოტოს შეცვლა") : t("ფოტოს ატვირთვა")}
          </button>
        </form>
      )}

      {athlete.status === "APPROVED" && canInvite && (
        <form action={sendInviteAction} className="rounded-xl border border-neutral-200 bg-white p-5">
          <h2 className="text-[16px] font-bold text-neutral-900">{t("კაბინეტი და E-CARD")}</h2>
          <p className="mt-1 text-sm text-neutral-500">
            {hasAccount ? t("ანგარიში არსებობს. შეგიძლიათ მოსაწვევის ხელახლა გაგზავნა.") : t("ანგარიში ჯერ არ არის.")}
            {athlete.reviewedAt ? ` ${t("დამტკიცდა")}: ${fmtDate(athlete.reviewedAt, t.lang)}.` : ""}
          </p>
          <input type="hidden" name="id" value={athlete.id} />
          {!hasAccount && (
            <input name="email" type="email" placeholder={athlete.parentEmail ?? athlete.email ?? t("ელფოსტა")} className={input} />
          )}
          <button className="mt-3 w-full rounded border border-neutral-900 py-2 text-sm font-medium hover:bg-neutral-100">
            {t("მოსაწვევის გაგზავნა")}
          </button>
        </form>
      )}
    </div>
  );
}
