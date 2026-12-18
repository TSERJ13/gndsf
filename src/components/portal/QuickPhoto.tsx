"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import PhotoInput from "@/components/PhotoInput";
import { useT } from "@/lib/i18n/client";

// Pick a photo → it is shrunk in the browser and uploaded at once (no extra "save").
// variant "icon": a small camera button for list rows; "card": photo + button for detail pages.
export default function QuickPhoto({
  action,
  id,
  back,
  current,
  variant = "icon",
}: {
  action: (fd: FormData) => void | Promise<void>;
  id: string;
  back?: string;
  current?: string | null;
  variant?: "icon" | "card";
}) {
  const t = useT();
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const inputId = `qp-${id}`;
  const label = current ? t("ფოტოს შეცვლა") : t("ფოტოს ატვირთვა");
  const onPreview = (url: string | null) => {
    if (!url) return;
    setPreview(url);
    setBusy(true);
    requestAnimationFrame(() => form.current?.requestSubmit());
  };
  return (
    <form ref={form} action={action} onClick={(e) => e.stopPropagation()} className={variant === "icon" ? "shrink-0" : ""}>
      <input type="hidden" name="id" value={id} />
      {back && <input type="hidden" name="back" value={back} />}
      <PhotoInput id={inputId} className="sr-only" hidePreview onPreview={onPreview} />
      {variant === "icon" ? (
        <label
          htmlFor={inputId}
          title={label}
          aria-label={label}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-[#8B1E0F]"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
        </label>
      ) : (
        <div className="flex items-center gap-4">
          {preview || current ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview ?? current ?? ""} alt="" className="h-20 w-20 shrink-0 rounded-2xl border border-neutral-200 object-cover object-top" />
          ) : (
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400">
              <Camera size={24} />
            </span>
          )}
          <div className="min-w-0">
            <label htmlFor={inputId} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-[13.5px] font-semibold text-neutral-800 hover:border-[#8B1E0F]/40 hover:text-[#8B1E0F]">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
              {busy ? t("იტვირთება…") : label}
            </label>
            <p className="mt-1.5 text-[12px] text-neutral-500">{t("არჩევისთანავე აიტვირთება და შემცირდება საშუალო ზომამდე.")}</p>
          </div>
        </div>
      )}
    </form>
  );
}
