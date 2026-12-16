"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { approveRegistration, rejectRegistration } from "../actions";
import { Check, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export default function ActionButtons({ id }: { id: string }) {
  const t = useT();
  const [isUpdating, setIsUpdating] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState("");
  const router = useRouter();

  async function handleConfirm() {
    if (!confirmAction) return;
    setIsUpdating(true);
    setError("");
    try {
      if (confirmAction === "approve") await approveRegistration(id);
      else await rejectRegistration(id);
      router.push(`/portal/e-cards?status=${confirmAction === "approve" ? "APPROVED" : "REJECTED"}`);
      router.refresh();
    } catch {
      setError(t("დაფიქსირდა შეცდომა — სცადეთ ხელახლა."));
      setIsUpdating(false);
    }
  }

  const approve = confirmAction === "approve";

  return (
    <>
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
        <div className="text-[15px] font-bold text-neutral-900">{t("გადაწყვეტილება")}</div>
        <p className="mt-1 text-[13px] leading-snug text-neutral-600">
          {t("დამტკიცებისას ათლეტს მიენიჭება GID და E-Card, ის გამოჩნდება ათლეტების სიაში და კლუბში.")}
        </p>
        <button
          onClick={() => setConfirmAction("approve")}
          disabled={isUpdating}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 py-3 text-[15px] font-bold text-white shadow-sm transition hover:bg-green-800 disabled:opacity-60"
        >
          <Check className="h-5 w-5" /> {t("E-Card-ის მინიჭება")}
        </button>
        <button
          onClick={() => setConfirmAction("reject")}
          disabled={isUpdating}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white py-2.5 text-[14px] font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
        >
          <X className="h-4 w-4" /> {t("უარყოფა")}
        </button>
      </div>

      {confirmAction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" onClick={() => !isUpdating && setConfirmAction(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-[18px] font-bold text-neutral-900">{approve ? t("E-Card-ის მინიჭება?") : t("განაცხადის უარყოფა?")}</h3>
            <p className="mt-2 text-[14px] text-neutral-600">
              {approve ? t("ათლეტს შეექმნება GID და ჩაიწერება კლუბში.") : t("განაცხადი გადავა უარყოფილებში.")}
            </p>
            {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setConfirmAction(null)} disabled={isUpdating} className="rounded-xl border border-neutral-300 px-4 py-2 text-[14px] font-medium text-neutral-700 hover:bg-neutral-50">
                {t("გაუქმება")}
              </button>
              <button
                onClick={handleConfirm}
                disabled={isUpdating}
                className={`rounded-xl px-5 py-2 text-[14px] font-bold text-white disabled:opacity-60 ${approve ? "bg-green-700 hover:bg-green-800" : "bg-red-600 hover:bg-red-700"}`}
              >
                {isUpdating ? t("მიმდინარეობს…") : approve ? t("მინიჭება") : t("უარყოფა")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
