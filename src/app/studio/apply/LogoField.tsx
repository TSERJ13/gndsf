"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import { LOGO_MAX_BYTES } from "./validate";

// Logo picker with an immediate preview and the 1 MB limit.
export default function LogoField() {
  const t = useT();
  const [file, setFile] = useState<{ name: string; kb: number; url: string } | null>(null);
  const [problem, setProblem] = useState("");

  return (
    <div>
      <label className="flex cursor-pointer items-center gap-2.5 text-[13px] focus-within:underline">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border text-[18px] text-gray-400 ${file ? "border-green-500" : "border-dashed border-gray-300"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {file ? <img src={file.url} alt="" className="h-full w-full object-contain" /> : "+"}
        </span>
        <span className="min-w-0 flex-1">
          {file ? (
            <>
              <span className="block font-bold text-green-700">✓ {t("ლოგო არჩეულია")}</span>
              <span className="block truncate text-[11px] text-gray-500">{file.name} · {file.kb} KB</span>
            </>
          ) : (
            <>
              <span className="block font-medium text-gray-700">{t("ლოგოს ატვირთვა")}</span>
              <span className={`block text-[11px] ${problem ? "font-bold text-red-700" : "text-gray-400"}`}>{problem || t("არასავალდებულო · მაქს. 1 მბ")}</span>
            </>
          )}
        </span>
        <input
          type="file"
          name="logo"
          accept="image/png,image/jpeg,image/webp,image/heic,image/heif"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setProblem("");
            if (!f) return setFile(null);
            if (!f.type.startsWith("image/") || f.size > LOGO_MAX_BYTES) {
              e.target.value = "";
              setFile(null);
              return setProblem(f.size > LOGO_MAX_BYTES ? t("ფაილი 1 მბ-ზე დიდია. აირჩიეთ უფრო პატარა.") : t("ეს ფაილი სურათი არ არის."));
            }
            setFile({ name: f.name, kb: Math.max(1, Math.round(f.size / 1024)), url: URL.createObjectURL(f) });
          }}
        />
      </label>
    </div>
  );
}
