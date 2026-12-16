"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Link2, Mail, MoreHorizontal, Share2, X } from "lucide-react";

const PAGE = "https://gndsf.ge/georgia-cup-2026";

const Fb = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5H16.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" /></svg>
);
const Wa = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zm0 16.4a7.4 7.4 0 0 1-3.8-1l-.3-.2-2.7.7.7-2.6-.2-.3A7.4 7.4 0 1 1 12 19.4zm4-5.5c-.2-.1-1.3-.7-1.5-.7s-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6 6 0 0 1-3-2.6c-.2-.4.2-.4.6-1.2.1-.1 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.4c-.2 0-.4.1-.6.3s-.8.8-.8 1.9.8 2.2.9 2.4a8.5 8.5 0 0 0 3.3 2.9c1.2.5 1.7.6 2.3.5.4-.1 1.3-.5 1.4-1s.2-1 .1-1.1l-.4-.2z" /></svg>
);
const Vb = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M11.9 2C7 2 3.6 3.8 3.2 9.6c-.2 3.3.4 6.3 3 7.9v3.3c0 .4.5.6.8.3l2.4-2.6c.9.1 1.7.1 2.6.1 4.9 0 8.4-1.8 8.8-7.6.4-6.3-2.8-9-8.9-9zm4.6 12.4c-.5.8-1.4 1.6-2.4 1.3-2.5-.8-5.4-3.7-6.2-6.2-.3-1 .5-1.9 1.3-2.4.4-.2.9-.1 1.1.2l.9 1.3c.2.3.2.8-.1 1.1l-.4.4c.4 1.4 1.7 2.7 3.1 3.1l.4-.4c.3-.3.8-.3 1.1-.1l1.3.9c.3.2.4.7.2 1.1z" /></svg>
);
const Tg = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M21.4 4.3 18.3 19c-.2 1-.8 1.3-1.7.8l-4.6-3.4-2.2 2.1c-.3.3-.5.5-1 .5l.3-4.7 8.6-7.8c.4-.3-.1-.5-.6-.2L6.5 13 2 11.6c-1-.3-1-1 .2-1.5l17.7-6.8c.8-.3 1.6.2 1.5 1z" /></svg>
);
const Xt = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z" /></svg>
);
const In = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M6.9 8.8H3.6V20h3.3V8.8zM5.2 3.5a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM20.4 13.6c0-3-1.6-4.9-4.2-4.9-1.4 0-2.4.8-2.8 1.5V8.8h-3.2V20h3.3v-5.6c0-1.5.3-2.9 2.1-2.9 1.8 0 1.8 1.7 1.8 3V20h3.3l-.3-6.4z" /></svg>
);

// One share button; tapping it fans out every place the page can be shared to.
export default function LiveShare({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCanNative(typeof navigator !== "undefined" && !!navigator.share);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const u = encodeURIComponent(PAGE);
  const go = (href: string) => window.open(href, "_blank", "noopener");

  const items: { key: string; label: string; icon: React.ReactNode; color: string; run: () => void }[] = [
    { key: "fb", label: "Facebook", icon: <Fb />, color: "#1877F2", run: () => go(`https://www.facebook.com/sharer/sharer.php?u=${u}`) },
    { key: "wa", label: "WhatsApp", icon: <Wa />, color: "#25D366", run: () => go(`https://wa.me/?text=${u}`) },
    { key: "vb", label: "Viber", icon: <Vb />, color: "#7360F2", run: () => (window.location.href = `viber://forward?text=${u}`) },
    { key: "tg", label: "Telegram", icon: <Tg />, color: "#229ED9", run: () => go(`https://t.me/share/url?url=${u}`) },
    { key: "x", label: "X", icon: <Xt />, color: "#000000", run: () => go(`https://x.com/intent/post?url=${u}`) },
    { key: "in", label: "LinkedIn", icon: <In />, color: "#0A66C2", run: () => go(`https://www.linkedin.com/sharing/share-offsite/?url=${u}`) },
    { key: "mail", label: "Email", icon: <Mail size={19} />, color: "#6b6b6b", run: () => (window.location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${u}`) },
    ...(canNative
      ? [{ key: "more", label: "სხვა", icon: <MoreHorizontal size={20} />, color: "#3f3f46", run: async () => { try { await navigator.share({ title, url: PAGE }); } catch {} } }]
      : []),
  ];

  return (
    <div ref={box} className="flex flex-col items-center">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`group relative inline-flex h-12 items-center gap-2.5 rounded-full px-6 text-[15px] font-bold transition-all duration-300 ${
          open ? "bg-white/10 text-white ring-1 ring-white/20" : "bg-gradient-to-b from-[#f0d08a] to-[#c99a3e] text-[#2a1405] shadow-[0_10px_30px_-8px_rgba(224,185,95,.55)] hover:brightness-110"
        }`}
      >
        <span className={`transition-transform duration-300 ${open ? "rotate-90" : ""}`}>{open ? <X size={18} /> : <Share2 size={18} />}</span>
        {open ? "დახურვა" : "გაზიარება"}
      </button>

      <div className={`grid w-full transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <div className="mx-auto mt-5 max-w-[620px] rounded-3xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm md:p-5">
            <div className="grid grid-cols-4 justify-items-center gap-y-4 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-3">
              {items.map((it, i) => (
                <button
                  key={it.key}
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={it.run}
                  style={{ transitionDelay: open ? `${i * 35}ms` : "0ms" }}
                  className={`flex w-[68px] flex-col items-center gap-1.5 transition-all duration-300 ease-out ${open ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-75 opacity-0"}`}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg ring-1 ring-white/15 transition hover:scale-110" style={{ background: it.color }}>
                    {it.icon}
                  </span>
                  <span className="text-[11px] text-white/70">{it.label}</span>
                </button>
              ))}
            </div>
            <div
              style={{ transitionDelay: open ? `${items.length * 35}ms` : "0ms" }}
              className={`mt-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/40 py-1.5 pl-4 pr-1.5 transition-all duration-300 ${open ? "opacity-100" : "opacity-0"}`}
            >
              <Link2 size={15} className="flex-none text-[#e0b95f]" />
              <span className="min-w-0 flex-1 truncate text-[13px] text-white/75">gndsf.ge/georgia-cup-2026</span>
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(PAGE);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  } catch {}
                }}
                className={`inline-flex h-9 flex-none items-center gap-1.5 rounded-full px-4 text-[13px] font-bold transition ${copied ? "bg-green-600 text-white" : "bg-[#e0b95f] text-[#2a1405] hover:brightness-110"}`}
              >
                {copied ? <Check size={15} /> : null}
                {copied ? "დაკოპირდა" : "კოპირება"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
