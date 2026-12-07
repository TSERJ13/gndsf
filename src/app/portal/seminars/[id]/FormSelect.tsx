"use client";

import { useEffect, useRef, useState } from "react";

type Opt = { value: string; label: string };

const DOTS: Record<string, string> = {
  PENDING: "bg-amber-500", CONFIRMED: "bg-green-600", SCHEDULED: "bg-green-600",
  WAITLIST: "bg-sky-500", DECLINED: "bg-red-500", CANCELLED: "bg-neutral-400",
};

// Site-styled replacement for <select> inside server-rendered forms.
// Renders a hidden input so the surrounding <form> submits the value as usual.
export default function FormSelect({
  name, defaultValue = "", options, placeholder,
}: {
  name: string;
  defaultValue?: string;
  options: Opt[];
  placeholder?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxH: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e.type === "keydown" && (e as KeyboardEvent).key !== "Escape") return;
      const t = e.target as Node;
      if ((e.type === "pointerdown" || e.type === "scroll") && (box.current?.contains(t) || btn.current?.contains(t))) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btn.current) {
      const r = btn.current.getBoundingClientRect();
      const need = Math.min(options.length * 44 + 12, 280);
      const below = window.innerHeight - r.bottom >= need + 12 || window.innerHeight - r.bottom > r.top;
      const maxH = Math.max(120, Math.min(280, (below ? window.innerHeight - r.bottom : r.top) - 16));
      setPos({ top: below ? r.bottom + 6 : r.top - 6 - Math.min(need, maxH), left: r.left, width: r.width, maxH });
    }
    setOpen((o) => !o);
  };

  const cur = options.find((o) => o.value === value);
  return (
    <>
      <input type="hidden" name={name} value={value} />
      <button
        ref={btn}
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`mt-1 flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-left text-sm normal-case tracking-normal text-neutral-900 outline-none transition ${open ? "border-[#7a1620] ring-2 ring-[#7a1620]/10" : "border-neutral-300 hover:border-neutral-400"}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {cur && DOTS[cur.value] && <i className={`h-2 w-2 shrink-0 rounded-full ${DOTS[cur.value]}`} />}
          <span className={`truncate ${cur ? "" : "text-neutral-400"}`}>{cur?.label ?? placeholder ?? "—"}</span>
        </span>
        <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 text-neutral-500 transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && pos && (
        <div
          ref={box}
          role="listbox"
          style={{ position: "fixed", top: pos.top, left: pos.left, width: Math.max(pos.width, 180), maxHeight: pos.maxH }}
          className="z-[100] overflow-y-auto rounded-xl border border-neutral-200 bg-white py-1 text-sm normal-case tracking-normal shadow-xl"
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              onClick={() => { setValue(o.value); setOpen(false); }}
              className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-neutral-50 ${o.value === value ? "font-semibold text-[#7a1620]" : "text-neutral-800"}`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                {DOTS[o.value] && <i className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOTS[o.value]}`} />}
                <span className="truncate">{o.label}</span>
              </span>
              {o.value === value && <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12l5 5 9-10" /></svg>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
