"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n/client";

export default function DocPreview({ id, url, name, contentType }: { id: string; url: string; name: string; contentType: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const isImg = contentType.startsWith("image/");
  const isPdf = contentType === "application/pdf";
  const canPreview = isImg || isPdf;
  return (
    <>
      <style>{`
        @keyframes docscan { 0% { top: -4px } 100% { top: calc(100% - 2px) } }
        #scan-${id} .scanline { display: none }
        #scan-${id}[data-scanning] .scanline { display: block; animation: docscan 1.1s ease-in-out infinite alternate }
        #scan-${id}[data-scanning] { border-color: #16a34a; box-shadow: 0 0 0 3px rgba(22,163,74,.25) }
      `}</style>
      <button
        id={`scan-${id}`}
        type="button"
        onClick={() => (canPreview ? setOpen(true) : window.open(url, "_blank"))}
        className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50 text-[11px] font-bold uppercase text-neutral-500 transition hover:border-[#8B1E0F]"
        title={t("ნახვა")}
      >
        {isImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : isPdf ? "PDF" : "DOC"}
        <span className="scanline pointer-events-none absolute inset-x-0 h-[3px] bg-green-500 shadow-[0_0_10px_3px_rgba(34,197,94,.8)]" />
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setOpen(false)}
        >
          <div className="relative flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-2.5">
              <span className="truncate text-sm font-semibold">{name}</span>
              <div className="flex items-center gap-2">
                <a href={url} target="_blank" rel="noreferrer" className="rounded-full border border-neutral-300 px-3 py-1 text-xs hover:bg-neutral-50">{t("ახალ გვერდზე")}</a>
                <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-[#8B1E0F] px-3 py-1 text-xs font-semibold text-white">{t("დახურვა")}</button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-neutral-100">
              {isImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={name} className="mx-auto max-h-[80vh] w-auto object-contain" />
              ) : (
                <iframe src={url} title={name} className="h-[80vh] w-full" />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
