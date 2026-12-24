"use client";

import { matchesAll } from "@/lib/textMatch";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export type DropdownOption = { value: string; label: string; hint?: string };

// Site-styled select: a button that opens our own list (search when the list is long).
export default function Dropdown({
  value,
  onChange,
  options,
  placeholder,
  icon,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: DropdownOption[];
  placeholder: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const list = q ? options.filter((o) => matchesAll(q, [o.label, o.hint])) : options;
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setQ("");
  };
  const row = (v: string, label: string, hint?: string) => (
    <button
      key={v || "_all"}
      type="button"
      onClick={() => pick(v)}
      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13.5px] transition-colors ${
        v === value ? "bg-[#8B1E0F]/[0.07] font-semibold text-[#8B1E0F]" : "text-neutral-700 hover:bg-neutral-100"
      }`}
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint && <span className="shrink-0 text-[12px] text-neutral-400">{hint}</span>}
      {v === value && <Check size={15} className="shrink-0" />}
    </button>
  );

  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={`flex h-10 w-full items-center gap-2 rounded-xl border bg-white px-3 text-left text-[13.5px] outline-none transition-colors ${
          open || value ? "border-[#8B1E0F] text-neutral-900" : "border-neutral-300 text-neutral-600 hover:border-neutral-400"
        }`}
      >
        {icon && <span className={value ? "text-[#8B1E0F]" : "text-neutral-400"}>{icon}</span>}
        <span className={`min-w-0 flex-1 truncate ${value ? "font-semibold" : ""}`}>{current?.label ?? placeholder}</span>
        <ChevronDown size={16} className={`shrink-0 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl">
          {options.length > 8 && (
            <div className="relative mb-1.5">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("ძებნა…")}
                className="h-9 w-full rounded-lg border border-neutral-200 bg-neutral-50 pl-8 pr-3 text-[13px] outline-none focus:border-[#8B1E0F] focus:bg-white"
              />
            </div>
          )}
          <div className="max-h-72 overflow-y-auto">
            {!q && row("", placeholder)}
            {list.map((o) => row(o.value, o.label, o.hint))}
            {list.length === 0 && <p className="px-3 py-3 text-center text-[13px] text-neutral-400">{t("ვერაფერი მოიძებნა")}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
