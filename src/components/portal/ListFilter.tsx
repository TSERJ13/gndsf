"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Building2, Search, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import Dropdown, { type DropdownOption } from "./Dropdown";

// Search box (+ optional studio picker) that keeps its state in the URL (?q=…&club=…).
export default function ListFilter({ placeholder, clubs }: { placeholder: string; clubs?: DropdownOption[] }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const club = sp.get("club") ?? "";
  const first = useRef(true);

  function go(next: Record<string, string>) {
    const p = new URLSearchParams(sp.toString());
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    start(() => router.replace(p.toString() ? `${path}?${p}` : path, { scroll: false }));
  }

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const tx = setTimeout(() => go({ q }), 300);
    return () => clearTimeout(tx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className={`flex flex-col gap-2 transition-opacity sm:flex-row ${pending ? "opacity-70" : ""}`}>
      <div className="relative min-w-0 flex-1">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          className="h-10 w-full rounded-xl border border-neutral-300 bg-white pl-9 pr-9 text-[13.5px] outline-none focus:border-[#8B1E0F]"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label={t("გასუფთავება")} className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100">
            <X size={14} />
          </button>
        )}
      </div>
      {clubs && clubs.length > 1 && (
        <Dropdown className="sm:w-64" value={club} onChange={(v) => go({ club: v })} options={clubs} placeholder={t("ყველა სტუდია")} icon={<Building2 size={16} />} />
      )}
    </div>
  );
}
