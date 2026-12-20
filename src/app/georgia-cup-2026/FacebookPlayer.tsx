"use client";

import { useState } from "react";
import { Maximize2 } from "lucide-react";
import { facebookEmbed } from "@/lib/live";
import { useT } from "@/lib/i18n/client";

// Facebook live in the site's frame. Facebook's own player handles sound and
// play; we add the LIVE badge and a full-screen button.
export default function FacebookPlayer({ url, title }: { url: string; title: string }) {
  const t = useT();
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const full = () => {
    const el = box as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
    else el.webkitRequestFullscreen?.();
  };
  return (
    <div ref={setBox} className="group relative aspect-video overflow-hidden bg-black" aria-label={title}>
      <iframe
        src={facebookEmbed(url)}
        title={title}
        className="absolute inset-0 h-full w-full border-0"
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen"
        allowFullScreen
      />
      <div className="pointer-events-none absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold tracking-wider text-white backdrop-blur">
        <span className="gc-dot gc-dot-live" />LIVE
      </div>
      <button
        type="button"
        onClick={full}
        aria-label={t("სრულ ეკრანზე")}
        className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75"
      >
        <Maximize2 size={17} />
      </button>
    </div>
  );
}
