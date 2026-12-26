"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Collapsed prices block; opens on its own button or when a link to #prices is followed.
export default function PricesPanel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const check = () => {
      if (window.location.hash === "#prices") {
        setOpen(true);
        requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      }
    };
    check();
    window.addEventListener("hashchange", check);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href="#prices"]');
      if (a) {
        e.preventDefault();
        setOpen(true);
        history.replaceState(null, "", "#prices");
        requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      }
    };
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", check);
      document.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <div ref={ref} id="prices" className="scroll-mt-24 border-t border-white/10 px-5 py-6 md:px-10 md:py-8">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-5 py-4 text-left transition ${open ? "border-[#c49a5b] bg-[#c49a5b]/10" : "border-white/15 bg-white/[0.04] hover:border-[#c49a5b]/60"}`}
      >
        <span>
          <span className="block text-[15px] font-bold uppercase tracking-wider text-[#e6c88f]">{title}</span>
          {hint && <span className="mt-0.5 block text-[13px] text-white/50">{hint}</span>}
        </span>
        <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 text-[#c49a5b] transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && <div className="mt-6 space-y-8">{children}</div>}
    </div>
  );
}
