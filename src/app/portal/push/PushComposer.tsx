"use client";
import Select from "@/components/Select";

import { useState } from "react";
import { Send } from "lucide-react";
import { useT } from "@/lib/i18n/client";

const input =
  "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#8B1E0F]";
const label = "text-[13px] font-semibold text-neutral-700";

export default function PushComposer({
  action,
  audiences,
  devices,
}: {
  action: (fd: FormData) => void | Promise<void>;
  audiences: { value: string; label: string }[];
  devices: number;
}) {
  const t = useT();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  return (
    <form
      action={action}
      onSubmit={() => setSending(true)}
      className="grid grid-cols-1 gap-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm md:grid-cols-[minmax(0,1fr)_300px] md:p-6"
    >
      <div className="space-y-4">
        <div>
          <div className="flex items-baseline justify-between">
            <label className={label} htmlFor="title">{t("სათაური")}</label>
            <span className="text-[11px] tabular-nums text-neutral-400">{title.length}/100</span>
          </div>
          <input id="title" name="title" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} className={input} />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label className={label} htmlFor="body">{t("ტექსტი")}</label>
            <span className="text-[11px] tabular-nums text-neutral-400">{body.length}/220</span>
          </div>
          <textarea id="body" name="body" rows={4} required maxLength={220} value={body} onChange={(e) => setBody(e.target.value)} className={input} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="audience">{t("ვის")}</label>
            <Select id="audience" name="audience" className={input} defaultValue="all">
              {audiences.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className={label} htmlFor="url">{t("გასახსნელი გვერდი")} <span className="font-normal text-neutral-400">{t("(არასავალდებულო)")}</span></label>
            <input id="url" name="url" placeholder="/news/…" className={input} />
          </div>
        </div>
        <button
          disabled={sending}
          className="inline-flex items-center gap-2 rounded-xl bg-[#8B1E0F] px-6 py-2.5 text-[14px] font-bold text-white shadow-sm transition hover:bg-[#741909] disabled:opacity-60"
        >
          <Send size={16} /> {sending ? t("იგზავნება…") : `${t("გაგზავნა")} (${devices} ${t("მოწყობილობა")})`}
        </button>
      </div>

      <div className="hidden md:block">
        <div className="mb-2 text-[12px] font-semibold text-neutral-500">{t("ასე გამოჩნდება ტელეფონზე")}</div>
        <div className="rounded-[28px] bg-gradient-to-b from-neutral-700 to-neutral-900 p-4 pb-10 pt-10 shadow-inner">
          <div className="rounded-2xl bg-white/95 p-3 shadow-lg backdrop-blur">
            <div className="mb-1 flex items-center gap-2 text-[11px] text-neutral-500">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#8B1E0F] text-[10px] font-black text-white">G</span>
              {t("GNDSF · ახლა")}
            </div>
            <div className="break-words text-[13.5px] font-semibold leading-snug text-neutral-900">{title || t("სათაური")}</div>
            <div className="mt-0.5 break-words text-[12.5px] leading-snug text-neutral-600">{body || t("შეტყობინების ტექსტი აქ გამოჩნდება.")}</div>
          </div>
        </div>
      </div>
    </form>
  );
}
