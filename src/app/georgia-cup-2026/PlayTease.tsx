"use client";

import { useState } from "react";
import { Play } from "lucide-react";

// The play button before the broadcast: it reacts like a real one (press,
// ripple) and says when the stream starts.
export default function PlayTease({ message }: { message: string }) {
  const [hit, setHit] = useState(0);
  return (
    <div className="relative flex flex-col items-center">
      <button
        type="button"
        onClick={() => setHit((n) => n + 1)}
        aria-label={message}
        className="relative flex h-11 w-11 items-center md:h-20 md:w-20 justify-center rounded-full bg-white/10 text-white ring-1 ring-white/25 backdrop-blur transition hover:scale-105 hover:bg-white/15 active:scale-95"
      >
        {hit > 0 && <span key={hit} className="absolute inset-0 animate-[gc-ripple_.9s_ease-out] rounded-full ring-2 ring-[#e0b95f]" />}
        <Play className="ml-0.5 h-4 w-4 md:ml-1 md:h-[30px] md:w-[30px]" fill="currentColor" />
      </button>
      <div className={`mb-0 mt-1.5 h-4 text-[12px] md:mb-1 md:mt-2.5 md:h-5 md:text-[13px] font-semibold text-[#e0b95f] transition-opacity duration-300 ${hit > 0 ? "opacity-100" : "opacity-0"}`}>{message}</div>
    </div>
  );
}
