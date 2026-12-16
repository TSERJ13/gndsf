"use client";

import { Children, useEffect, useState, type ReactNode } from "react";

// One banner slot on the home page: the banners take turns, each staying
// for one full cycle of its own scenes (14 s), with a soft cross-fade.
export default function BannerRotator({ children, every = 14000 }: { children: ReactNode; every?: number }) {
  const items = Children.toArray(children);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), every);
    return () => clearInterval(t);
  }, [items.length, every]);
  return (
    <div className="relative">
      {items.map((el, n) => (
        <div
          key={n}
          aria-hidden={n !== i}
          className={`transition-opacity duration-700 ${n === 0 ? "relative" : "absolute inset-0"} ${n === i ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0"}`}
        >
          {el}
        </div>
      ))}
      {items.length > 1 && (
        <div className="absolute bottom-[3.5%] left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
          {items.map((_, n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n + 1}`}
              onClick={() => setI(n)}
              className={`h-1.5 rounded-full transition-all ${n === i ? "w-5 bg-[#e0b95f]" : "w-1.5 bg-white/40"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
