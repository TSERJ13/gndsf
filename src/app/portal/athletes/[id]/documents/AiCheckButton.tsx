"use client";
import { useEffect } from "react";
import { useFormStatus } from "react-dom";
import { useT } from "@/lib/i18n/client";
import { ScanSearch } from "lucide-react";

// Submit button for the AI check: while pending it switches the document
// thumbnail (id "scan-<docId>") into scanning mode (green sweeping line).
export default function AiCheckButton({ docId, again = false }: { docId: string; again?: boolean }) {
  const t = useT();
  const { pending } = useFormStatus();
  useEffect(() => {
    const el = document.getElementById(`scan-${docId}`);
    if (!el) return;
    if (pending) el.setAttribute("data-scanning", "1");
    else el.removeAttribute("data-scanning");
    return () => el.removeAttribute("data-scanning");
  }, [pending, docId]);
  return (
    <button
      disabled={pending}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 text-[13px] font-medium text-neutral-700 transition-colors hover:border-[#8B1E0F] hover:text-[#8B1E0F] disabled:border-green-500 disabled:bg-green-50 disabled:text-green-800"
    >
      {pending ? (
        <>
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-green-600 border-t-transparent" />
          {t("ამოწმებს…")}
        </>
      ) : (
        <>
          <ScanSearch size={15} />
          {again ? t("ხელახლა შემოწმება") : t("AI შემოწმება")}
        </>
      )}
    </button>
  );
}
