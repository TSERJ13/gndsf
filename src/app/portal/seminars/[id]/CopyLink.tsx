"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";

export default function CopyLink({ url }: { url: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <div className="flex gap-2">
      <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-neutral-50 px-2 py-2 text-xs" />
      <button
        type="button"
        onClick={async () => {
          try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* ignore */ }
        }}
        className="shrink-0 rounded-xl bg-[#8B1E0F] px-3 py-2 text-xs font-semibold text-white"
      >
        {done ? "✓" : t("კოპირება")}
      </button>
    </div>
  );
}
