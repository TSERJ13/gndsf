"use client";

import { matchesAll } from "@/lib/textMatch";
import { useState, useRef, useEffect } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { useT } from "@/lib/i18n/client";

type AthleteOption = {
  id: string;
  firstName: string;
  lastName: string;
  gid: string;
  club?: string | null;
};

// Athlete picker in the site's dropdown style: type to search by name, GID or studio.
export default function SearchableAthleteSelect({
  name,
  options,
  placeholder = "აირჩიეთ სპორტსმენი...",
  defaultId,
  onPick,
}: {
  name: string;
  options: AthleteOption[];
  placeholder?: string;
  defaultId?: string;
  onPick?: (a: AthleteOption | null) => void;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<AthleteOption | null>(() => options.find((o) => o.id === defaultId) ?? null);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = options.filter((o) => matchesAll(query, [o.firstName, o.lastName, o.gid, o.club]));

  useEffect(() => {
    onPick?.(selected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <input type="hidden" name={name} value={selected?.id || ""} />
      <input tabIndex={-1} aria-hidden required value={selected?.id || ""} onChange={() => {}} className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0" />
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex h-11 w-full items-center gap-2 rounded-xl border bg-white px-3 text-left text-[14px] transition-colors ${isOpen ? "border-[#8B1E0F] ring-2 ring-[#8B1E0F]/10" : "border-neutral-300 hover:border-neutral-400"}`}
      >
        {selected ? (
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold text-neutral-900">{selected.firstName} {selected.lastName}</span>
            <span className="text-neutral-400"> · {selected.club ?? selected.gid}</span>
          </span>
        ) : (
          <span className="min-w-0 flex-1 truncate text-neutral-400">{t(placeholder)}</span>
        )}
        <ChevronDown size={16} className={`shrink-0 text-neutral-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl">
          <div className="relative mb-1.5">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("ძებნა: სახელი, GID, სტუდია…")}
              className="h-9 w-full rounded-lg border border-neutral-200 bg-neutral-50 pl-8 pr-3 text-[13px] outline-none focus:border-[#8B1E0F] focus:bg-white"
            />
          </div>
          <div className="max-h-64 overflow-y-auto">
            {filtered.length === 0 && <p className="px-3 py-3 text-center text-[13px] text-neutral-400">{t("ვერ მოიძებნა")}</p>}
            {filtered.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  setSelected(a);
                  setQuery("");
                  setIsOpen(false);
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13.5px] transition-colors ${selected?.id === a.id ? "bg-[#8B1E0F]/[0.07] text-[#8B1E0F]" : "text-neutral-700 hover:bg-neutral-100"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{a.firstName} {a.lastName}</span>
                  <span className="block truncate text-[11.5px] text-neutral-400">{a.gid}{a.club ? ` · ${a.club}` : ""}</span>
                </span>
                {selected?.id === a.id && <Check size={15} className="shrink-0" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
