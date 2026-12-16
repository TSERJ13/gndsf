"use client";

import { useEffect, useState } from "react";

// Ticking countdown to the start of the broadcast (days · hours · minutes · seconds).
export default function Countdown({ to, labels }: { to: string; labels: [string, string, string, string] }) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null || now >= target) return null;
  const sec = Math.floor((target - now) / 1000);
  const parts = [Math.floor(sec / 86400), Math.floor((sec % 86400) / 3600), Math.floor((sec % 3600) / 60), sec % 60];
  return (
    <div className="relative flex gap-2">
      {parts.map((v, i) => (
        <div key={i} className="w-[62px] rounded-xl md:w-[84px] border border-white/15 bg-black/40 py-2 text-center">
          <div className="text-[24px] font-black tabular-nums leading-none md:text-[34px]">{String(v).padStart(2, "0")}</div>
          <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/55">{labels[i]}</div>
        </div>
      ))}
    </div>
  );
}
