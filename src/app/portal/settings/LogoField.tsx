"use client";

import { useState } from "react";
import { ImagePlus } from "lucide-react";
import PhotoInput from "@/components/PhotoInput";
import { useT } from "@/lib/i18n/client";

// Current logo + a tidy "change" button; the chosen file previews in place.
export default function LogoField({ current }: { current: string | null }) {
  const t = useT();
  const [preview, setPreview] = useState<string | null>(null);
  const src = preview ?? current;
  return (
    <div className="flex items-center gap-3">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-16 w-16 shrink-0 rounded-2xl border border-neutral-200 bg-white object-contain p-1" />
      ) : (
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 text-neutral-400">
          <ImagePlus size={22} />
        </span>
      )}
      <label htmlFor="c-logo" className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 px-4 text-[13px] font-semibold text-neutral-800 hover:border-[#8B1E0F]/40 hover:text-[#8B1E0F]">
        <ImagePlus size={16} />
        {src ? t("ლოგოს შეცვლა") : t("ლოგოს ატვირთვა")}
      </label>
      <PhotoInput id="c-logo" name="logo" logo className="sr-only" hidePreview onPreview={setPreview} />
    </div>
  );
}
