"use client";

// The site's one dropdown: a drop-in replacement for <select> (same props: name,
// defaultValue / value + onChange, required, <option> children). The list opens
// in our style, floats above cards (portal), and gets a search box when long.
// Inside a <form> it submits like a native select (hidden input with `name`).
import { matchesAll } from "@/lib/textMatch";
import { Children, isValidElement, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { useT } from "@/lib/i18n/client";

type Opt = { value: string; label: string; disabled?: boolean };

function text(n: ReactNode): string {
  if (n == null || typeof n === "boolean") return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(text).join("");
  if (isValidElement(n)) return text((n.props as { children?: ReactNode }).children);
  return "";
}

function collect(children: ReactNode, out: Opt[] = []): Opt[] {
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return;
    const p = c.props as { value?: string | number; children?: ReactNode; disabled?: boolean };
    if (c.type === "option") out.push({ value: String(p.value ?? text(p.children)), label: text(p.children), disabled: p.disabled });
    else collect(p.children, out);
  });
  return out;
}

// keep only layout classes from what callers passed for the old <Select>
const layout = (cls = "") =>
  cls
    .split(/\s+/)
    .filter((c) => /^(-?m[trblxy]?-|w-|min-w-|max-w-|flex-|basis-|grow|shrink|col-|row-|self-|order-|sm:|md:|lg:)/.test(c) && !/(border|bg-|text-|px-|py-|p-|h-|rounded)/.test(c))
    .join(" ");

export default function Select({
  name,
  id,
  defaultValue,
  value: controlled,
  onChange,
  required,
  disabled,
  className,
  placeholder,
  children,
}: {
  name?: string;
  id?: string;
  defaultValue?: string | number;
  value?: string | number;
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  children?: ReactNode;
}) {
  const t = useT();
  const opts = collect(children);
  const [inner, setInner] = useState(String(defaultValue ?? opts[0]?.value ?? ""));
  const value = controlled !== undefined ? String(controlled) : inner;
  const current = opts.find((o) => o.value === value);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxH: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 240 && above > below;
    setPos({
      left: Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 220) - 8)),
      width: Math.max(r.width, 220),
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
      maxH: Math.min(340, up ? above : below),
    });
  };
  useLayoutEffect(() => {
    if (open) place();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      const tg = e.target as Node;
      if (!btn.current?.contains(tg) && !pop.current?.contains(tg)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const re = (e: Event) => {
      if (pop.current?.contains(e.target as Node)) return;
      place();
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", re, true);
    window.addEventListener("resize", re);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", re, true);
      window.removeEventListener("resize", re);
    };
  }, [open]);

  const pick = (v: string) => {
    if (controlled === undefined) setInner(v);
    onChange?.({ target: { value: v, name } });
    setOpen(false);
    setQ("");
    btn.current?.focus();
  };
  const list = q ? opts.filter((o) => matchesAll(q, [o.label])) : opts;
  const shown = current && current.value !== "" ? current.label : current?.label || placeholder || t("— აირჩიეთ —");
  const muted = !current || current.value === "";

  return (
    <div className={`relative ${layout(className) || "w-full"}`}>
      {name && <input type="hidden" name={name} value={value} />}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value}
          onChange={() => {}}
          onInvalid={() => btn.current?.focus()}
          className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0"
        />
      )}
      <button
        ref={btn}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-10 w-full items-center gap-2 rounded-xl border bg-white px-3 text-left text-[14px] outline-none transition-colors disabled:opacity-50 ${
          open ? "border-[#8B1E0F] ring-2 ring-[#8B1E0F]/10" : "border-neutral-300 hover:border-neutral-400 focus-visible:border-[#8B1E0F]"
        }`}
      >
        <span className={`min-w-0 flex-1 truncate ${muted ? "text-neutral-400" : "text-neutral-900"}`}>{shown}</span>
        <ChevronDown size={16} className={`shrink-0 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={pop}
            role="listbox"
            style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
            className="fixed z-[300] flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white p-1.5 text-[14px] shadow-[0_12px_40px_rgba(0,0,0,0.14)]"
          >
            {opts.length > 8 && (
              <div className="relative mb-1.5 shrink-0">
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
            <div className="overflow-y-auto overscroll-contain" style={{ maxHeight: pos.maxH - (opts.length > 8 ? 52 : 12) }}>
              {list.map((o) => (
                <button
                  key={o.value + o.label}
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  disabled={o.disabled}
                  onClick={() => pick(o.value)}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors disabled:opacity-40 ${
                    o.value === value ? "bg-[#8B1E0F]/[0.07] font-semibold text-[#8B1E0F]" : "text-neutral-700 hover:bg-neutral-100"
                  }`}
                >
                  <span className="min-w-0 flex-1">{o.label}</span>
                  {o.value === value && <Check size={15} className="shrink-0" />}
                </button>
              ))}
              {list.length === 0 && <p className="px-3 py-3 text-center text-[13px] text-neutral-400">{t("ვერაფერი მოიძებნა")}</p>}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
