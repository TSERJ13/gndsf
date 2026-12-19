"use client";

import { useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import { UploadCloud } from "lucide-react";
import { registerAthleteDoc } from "./actions";
import { useT } from "@/lib/i18n/client";

const MAX = 10 * 1024 * 1024;
const OK_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export default function DocUploader({ athleteId }: { athleteId: string }) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [status, setStatus] = useState<
    { kind: "idle" } | { kind: "busy"; pct: number } | { kind: "error"; msg: string }
  >({ kind: "idle" });

  async function onUpload(file?: File) {
    if (!file) return setStatus({ kind: "error", msg: t("აირჩიეთ ფაილი.") });
    if (!OK_TYPES.has(file.type)) {
      return setStatus({ kind: "error", msg: t("დაშვებულია: PDF, JPG, PNG, Word.") });
    }
    if (file.size > MAX) return setStatus({ kind: "error", msg: t("ფაილი 10 MB-ზე დიდია.") });

    setStatus({ kind: "busy", pct: 0 });
    try {
      const blob = await upload(file.name, file, {
        access: "public",
        handleUploadUrl: "/api/athlete-docs/upload",
        clientPayload: athleteId,
        onUploadProgress: ({ percentage }) => setStatus({ kind: "busy", pct: Math.round(percentage) }),
      });
      await registerAthleteDoc({
        athleteId,
        name: file.name,
        size: file.size,
        contentType: file.type,
        url: blob.url,
      });
      window.location.href = `/portal/athletes/${athleteId}/documents?ok=uploaded`;
    } catch (e) {
      setStatus({ kind: "error", msg: (e as Error).message || t("ატვირთვა ვერ მოხერხდა.") });
    }
  }

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <label
        onDragEnter={(e) => { e.preventDefault(); setOver(true); }}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setOver(true); }}
        onDragLeave={(e) => { e.preventDefault(); setOver(false); }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files?.[0];
          if (!f || !inputRef.current) return;
          const dt = new DataTransfer();
          dt.items.add(f);
          inputRef.current.files = dt.files;
          setPicked(f.name);
          onUpload(f);
        }}
        className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors ${status.kind === "busy" ? "pointer-events-none" : ""} hover:border-[#8B1E0F] hover:bg-[#8B1E0F]/5 ${over ? "border-[#8B1E0F] bg-[#8B1E0F]/10" : picked ? "border-green-500 bg-green-50" : "border-neutral-300"}`}
      >
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${picked ? "bg-green-100 text-green-700" : "bg-[#8B1E0F]/10 text-[#8B1E0F]"}`}>
          <UploadCloud size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold text-neutral-800">
            {status.kind === "busy" ? `${t("იტვირთება…")} ${status.pct}%` : picked ?? (over ? t("გაუშვით აქ") : t("დოკუმენტის ატვირთვა"))}
          </span>
          <span className="block truncate text-[12px] text-neutral-500">{t("PDF, JPG, PNG, Word · მაქს. 10 MB")}</span>
        </span>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
          className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0]; setPicked(f?.name ?? null); if (f) onUpload(f); }}
        />
      </label>
      {status.kind === "busy" && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100">
          <div className="h-full bg-[#8B1E0F] transition-all" style={{ width: `${status.pct}%` }} />
        </div>
      )}
      {status.kind === "error" && (
        <p className="mt-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-[13px] text-red-800">{status.msg}</p>
      )}
    </div>
  );
}
