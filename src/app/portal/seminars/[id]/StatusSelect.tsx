"use client";

import { useEffect, useRef, useState, useTransition } from "react";

type Opt = { value: string; label: string };

const DOT: Record<string, string> = {
  PENDING: "bg-amber-500",
  CONFIRMED: "bg-green-600",
  WAITLIST: "bg-sky-500",
  CANCELLED: "bg-neutral-400",
};
const PILL: Record<string, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-900",
  CONFIRMED: "border-green-200 bg-green-50 text-green-900",
  WAITLIST: "border-sky-200 bg-sky-50 text-sky-900",
  CANCELLED: "border-neutral-200 bg-neutral-100 text-neutral-600",
};

// Custom status dropdown: saves immediately on pick (no OK button).
export default function StatusSelect({
  id, status, options, action, block = false,
}: {
  id: string;
  status: string;
  options: Opt[];
  action: (fd: FormData) => void | Promise<void>;
  block?: boolean;
}) {
  const [value, setValue] = useState(status);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const [pending, start] = useTransition();
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e.type === "keydown" && (e as KeyboardEvent).key !== "Escape") return;
      if (e.type === "pointerdown" && (box.current?.contains(e.target as Node) || btn.current?.contains(e.target as Node))) return;
      setOpen(false);
    };
    const move = () => setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    window.addEventListener("scroll", move, true);
    window.addEventListener("resize", move);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
      window.removeEventListener("scroll", move, true);
      window.removeEventListener("resize", move);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btn.current) {
      const r = btn.current.getBoundingClientRect();
      const w = Math.max(r.width, 190);
      const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
      const below = window.innerHeight - r.bottom > 200;
      setPos({ top: below ? r.bottom + 6 : r.top - 6 - options.length * 44 - 8, left, width: w });
    }
    setOpen((o) => !o);
  };

  const pick = (v: string) => {
    setOpen(false);
    if (v === value) return;
    setValue(v);
    const fd = new FormData();
    fd.set("id", id);
    fd.set("status", v);
    start(() => { void action(fd); });
  };

  const cur = options.find((o) => o.value === value);
  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex items-center justify-between gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:shadow-sm ${block ? "w-full" : ""} ${PILL[value] ?? PILL.PENDING} ${pending ? "opacity-60" : ""}`}
      >
        <span className="flex items-center gap-2"><i className={`h-2 w-2 rounded-full ${DOT[value] ?? "bg-neutral-400"}`} />{cur?.label ?? value}</span>
        <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && pos && (
        <div
          ref={box}
          role="listbox"
          style={{ position: "fixed", top: pos.top, left: pos.left, width: pos.width }}
          className="z-[100] overflow-hidden rounded-xl border border-neutral-200 bg-white py-1 text-sm shadow-xl"
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              onClick={() => pick(o.value)}
              className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-neutral-50 ${o.value === value ? "font-semibold text-[#7a1620]" : "text-neutral-800"}`}
            >
              <span className="flex items-center gap-2.5"><i className={`h-2.5 w-2.5 rounded-full ${DOT[o.value] ?? "bg-neutral-400"}`} />{o.label}</span>
              {o.value === value && <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12l5 5 9-10" /></svg>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
