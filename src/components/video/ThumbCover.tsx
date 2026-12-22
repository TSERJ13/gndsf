"use client";

import { Play } from "lucide-react";

// A video's YouTube thumbnail with our play button (falls back to the smaller thumbnail).
export default function ThumbCover({ youtubeId, play = true }: { youtubeId: string; play?: boolean }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-[#0d0507]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://i.ytimg.com/vi/${youtubeId}/maxresdefault.jpg`}
        onLoad={(e) => { const i = e.currentTarget; if (i.naturalWidth <= 120 && !i.src.includes("hqdefault")) i.src = `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`; }}
        onError={(e) => { const i = e.currentTarget; if (!i.src.includes("hqdefault")) i.src = `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`; }}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-black/20" />
      {play && (
        <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-[#8B1E0F] shadow-lg md:h-16 md:w-16">
          <Play size={26} className="ml-1" fill="currentColor" />
        </span>
      )}
    </div>
  );
}
