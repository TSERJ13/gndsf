"use client";
import { useEffect } from "react";
import { useFormStatus } from "react-dom";
import { useT } from "@/lib/i18n/client";

// Submit button for the AI check: while pending it switches the document
// thumbnail (id "scan-<docId>") into scanning mode (green sweeping line).
export default function AiCheckButton({ docId }: { docId: string }) {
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
      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3 py-1 text-xs hover:bg-neutral-50 disabled:border-green-500 disabled:bg-green-50 disabled:text-green-800"
    >
      {pending ? (
        <>
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-green-600 border-t-transparent" />
          {t("ამოწმებს…")}
        </>
      ) : (
        t("🔍 AI შემოწმება")
      )}
    </button>
  );
}
