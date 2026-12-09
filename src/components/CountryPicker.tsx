"use client";

// Searchable dropdown in the site's style (replaces the native <select>).
// Searches by Georgian or English name or by the code.
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Check } from "lucide-react";

export type Country = { code: string; name: string; en?: string };

export default function CountryPicker({
  id, name, value, onChange, top, rest,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (code: string) => void;
  top: Country[];
  rest: Country[];
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const searchEl = useRef<HTMLInputElement>(null);
  const all = useMemo(() => [...top, ...rest], [top, rest]);
  const current = all.find((c) => c.code === value);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return { top, rest };
    const hit = (c: Country) => c.name.toLowerCase().includes(s) || (c.en ?? "").toLowerCase().includes(s) || c.code.toLowerCase() === s;
    return { top: [] as Country[], rest: all.filter(hit) };
  }, [q, top, rest, all]);
  const flat = [...list.top, ...list.rest];

  useEffect(() => {
    if (!open) return;
    searchEl.current?.focus();
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  const pick = (c: Country) => { onChange(c.code); setOpen(false); setQ(""); };

  const row = (c: Country, i: number) => (
    <li key={c.code}>
      <button
        type="button"
        onMouseEnter={() => setCursor(i)}
        onClick={() => pick(c)}
        className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-[14px] ${i === cursor ? "bg-[#8B1E0F]/10" : ""} ${c.code === value ? "font-bold text-[#8B1E0F]" : "text-gray-800"}`}
      >
        <span>{c.name}</span>
        {c.code === value && <Check size={15} />}
      </button>
    </li>
  );

  return (
    <div ref={box} className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        id={id}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="mt-1 flex w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-left text-[16px] text-gray-900 outline-none transition-colors focus:border-[#8B1E0F] focus:ring-2 focus:ring-[#8B1E0F]/15 md:text-[15px]"
      >
        <span className="truncate">{current?.name ?? "—"}</span>
        <ChevronDown size={18} className={`shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
          <div className="flex items-center gap-2 border-b border-gray-100 px-3.5 py-2.5">
            <Search size={16} className="shrink-0 text-gray-400" />
            <input
              ref={searchEl}
              value={q}
              onChange={(e) => { setQ(e.target.value); setCursor(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, flat.length - 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
                else if (e.key === "Enter") { e.preventDefault(); if (flat[cursor]) pick(flat[cursor]); }
                else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
              }}
              placeholder="ძებნა…"
              autoComplete="off"
              className="w-full bg-transparent text-[15px] outline-none placeholder:text-gray-400"
            />
          </div>
          <ul role="listbox" className="max-h-64 overflow-y-auto py-1">
            {list.top.map((c, i) => row(c, i))}
            {list.top.length > 0 && <li aria-hidden className="my-1 border-t border-gray-100" />}
            {list.rest.map((c, i) => row(c, list.top.length + i))}
            {flat.length === 0 && <li className="px-3.5 py-3 text-[14px] text-gray-400">ვერ მოიძებნა</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
