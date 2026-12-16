"use client";

import { Children, useEffect, useState, type ReactNode } from "react";

// One banner slot on the home page. Each banner plays its own scenes from the
// start to the end (one 14 s cycle; we move on just before it loops), then gives way to the next with a soft
// cross-fade and a slight zoom. The incoming banner is mounted afresh, so its
// animation always begins at the first scene.
export default function BannerRotator({ children, every = 13400 }: { children: ReactNode; every?: number }) {
  const items = Children.toArray(children);
  const [cur, setCur] = useState({ i: 0, n: 0 });
  const [prev, setPrev] = useState<{ i: number; n: number } | null>(null);

  const go = (i: number) => {
    setCur((c) => {
      if (i === c.i) return c;
      setPrev(c);
      return { i, n: c.n + 1 };
    });
  };

  useEffect(() => {
    if (items.length < 2) return;
    const t = setTimeout(() => go((cur.i + 1) % items.length), every);
    return () => clearTimeout(t);
  }, [cur, items.length, every]);

  useEffect(() => {
    if (!prev) return;
    const t = setTimeout(() => setPrev(null), 900);
    return () => clearTimeout(t);
  }, [prev]);

  return (
    <div className="relative overflow-hidden">
      {/* keeps the slot's height */}
      <div className="invisible" aria-hidden inert>{items[0]}</div>
      {prev && (
        <div key={`c${prev.n}`} className="br-out absolute inset-0" aria-hidden>
          {items[prev.i]}
        </div>
      )}
      <div key={`c${cur.n}`} className={`absolute inset-0 ${cur.n > 0 ? "br-in" : ""}`}>
        {items[cur.i]}
      </div>
      {items.length > 1 && (
        <div className="absolute bottom-[3.5%] left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
          {items.map((_, n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n + 1}`}
              onClick={() => go(n)}
              className={`h-1.5 overflow-hidden rounded-full transition-all ${n === cur.i ? "w-6 bg-white/25" : "w-1.5 bg-white/40"}`}
            >
              {n === cur.i && <span key={cur.n} className="block h-full rounded-full bg-[#e0b95f]" style={{ animation: `br-progress ${every}ms linear forwards` }} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
