"use client";

import { useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { LOGO_MAX_BYTES } from "./validate";

// Logo picker at the top of the form: round preview, 1 MB limit.
export default function LogoField() {
  const t = useT();
  const [url, setUrl] = useState("");
  const [problem, setProblem] = useState("");
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="flex shrink-0 flex-col items-center sm:w-36">
    <label className="group flex cursor-pointer flex-col items-center gap-1.5 text-center">
      <span className="relative">
        <span className={`flex h-32 w-32 items-center justify-center overflow-hidden rounded-2xl border-2 bg-gray-50 text-[30px] text-gray-400 group-focus-within:ring-2 group-focus-within:ring-[#8B1E0F]/30 ${url ? "border-green-500" : problem ? "border-red-400" : "border-dashed border-gray-300"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={url} alt="" className="h-full w-full object-contain" /> : "+"}
        </span>
        {url && <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-green-600 text-[12px] font-bold text-white">✓</span>}
      </span>
      <span className={`text-[12px] font-medium ${url ? "text-green-700" : "text-gray-700"}`}>{url ? t("ლოგო არჩეულია") : t("ლოგოს ატვირთვა")}</span>
      {!url && <span className={`text-[11px] ${problem ? "font-bold text-red-700" : "text-gray-400"}`}>{problem || t("არასავალდებულო · მაქს. 1 მბ")}</span>}
      <input
        ref={input}
        type="file"
        name="logo"
        accept="image/png,image/jpeg,image/webp,image/heic,image/heif"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          setProblem("");
          setUrl("");
          if (!f) return;
          if (!f.type.startsWith("image/") || f.size > LOGO_MAX_BYTES) {
            e.target.value = "";
            return setProblem(f.size > LOGO_MAX_BYTES ? t("ფაილი 1 მბ-ზე დიდია. აირჩიეთ უფრო პატარა.") : t("ეს ფაილი სურათი არ არის."));
          }
          setUrl(URL.createObjectURL(f));
        }}
      />
    </label>
    {url && (
      <button
        type="button"
        className="mt-1 text-[11px] text-gray-500 underline"
        onClick={() => {
          if (input.current) input.current.value = "";
          setUrl("");
        }}
      >
        {t("ლოგოს მოხსნა")}
      </button>
    )}
    </div>
  );
}
