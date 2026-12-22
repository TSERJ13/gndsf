"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import LivePlayer from "@/app/georgia-cup-2026/LivePlayer";
import { useT } from "@/lib/i18n/client";

// An archive card: a click plays the video in a pop-up on the same page
// (Esc, the close button or a click outside closes it).
export default function VideoPopupCard({
  youtubeId,
  title,
  thumb,
  playerCover,
  children,
}: {
  youtubeId: string;
  title: string;
  thumb: ReactNode;
  playerCover?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group block w-full overflow-hidden rounded-2xl border border-gray-100 bg-white text-left shadow-[0_4px_20px_rgb(0,0,0,0.05)] transition-transform hover:-translate-y-1"
      >
        <div className="relative aspect-video w-full overflow-hidden">{thumb}</div>
        {children}
      </button>
      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[500] flex items-center justify-center bg-black/85 px-3 py-6 backdrop-blur-sm md:px-8"
          >
            <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-5xl">
              <div className="mb-3 flex items-start justify-between gap-4">
                <h2 className="text-[16px] font-bold leading-snug text-white md:text-[20px]">{title}</h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t("დახურვა")}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="rounded-[20px] bg-gradient-to-b from-[#e0b95f]/80 via-[#e0b95f]/15 to-[#e0b95f]/45 p-[1.5px] md:rounded-[26px]">
                <div className="overflow-hidden rounded-[19px] bg-[#050203] md:rounded-[24.5px]">
                  <LivePlayer id={youtubeId} live={false} title={title} cover={playerCover} />
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
