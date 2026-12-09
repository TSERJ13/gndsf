"use client";
import { useState } from "react";

export default function DocPreview({ url, name, contentType }: { url: string; name: string; contentType: string }) {
  const [open, setOpen] = useState(false);
  const isImg = contentType.startsWith("image/");
  const isPdf = contentType === "application/pdf";
  const canPreview = isImg || isPdf;
  return (
    <>
      <button
        type="button"
        onClick={() => (canPreview ? setOpen(true) : window.open(url, "_blank"))}
        className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50 text-[11px] font-bold uppercase text-neutral-500 transition hover:border-[#8B1E0F]"
        title="ნახვა"
      >
        {isImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : isPdf ? "PDF" : "DOC"}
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
                <a href={url} target="_blank" rel="noreferrer" className="rounded-full border border-neutral-300 px-3 py-1 text-xs hover:bg-neutral-50">ახალ გვერდზე</a>
                <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-[#8B1E0F] px-3 py-1 text-xs font-semibold text-white">დახურვა</button>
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
