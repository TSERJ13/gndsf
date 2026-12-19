"use client";

import { useState } from "react";
import { Paperclip } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// Our own file field: Georgian label and the chosen file's name instead of the
// browser's "Choose File / No file chosen". Submits with the form like a plain input.
export default function FilePick({ name, id, accept, required, hint }: { name: string; id?: string; accept?: string; required?: boolean; hint?: string }) {
  const t = useT();
  const [file, setFile] = useState<string | null>(null);
  return (
    <label className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-3 py-2.5 transition-colors hover:border-[#8B1E0F] ${file ? "border-green-500 bg-green-50" : "border-neutral-300 bg-white"}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${file ? "bg-green-100 text-green-700" : "bg-neutral-100 text-neutral-500"}`}>
        <Paperclip size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-neutral-800">{file ?? t("ფაილის არჩევა")}</span>
        {hint && !file && <span className="block truncate text-[12px] text-neutral-500">{hint}</span>}
      </span>
      <input id={id} name={name} type="file" accept={accept} required={required} className="sr-only" onChange={(e) => setFile(e.target.files?.[0]?.name ?? null)} />
    </label>
  );
}
