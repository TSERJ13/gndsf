"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Link2, MoreHorizontal, Share2, X } from "lucide-react";

const PAGE = "https://gndsf.ge/georgia-cup-2026";

const Fb = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5H16.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" /></svg>
);
const Wa = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zm0 16.4a7.4 7.4 0 0 1-3.8-1l-.3-.2-2.7.7.7-2.6-.2-.3A7.4 7.4 0 1 1 12 19.4zm4-5.5c-.2-.1-1.3-.7-1.5-.7s-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6 6 0 0 1-3-2.6c-.2-.4.2-.4.6-1.2.1-.1 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.4c-.2 0-.4.1-.6.3s-.8.8-.8 1.9.8 2.2.9 2.4a8.5 8.5 0 0 0 3.3 2.9c1.2.5 1.7.6 2.3.5.4-.1 1.3-.5 1.4-1s.2-1 .1-1.1l-.4-.2z" /></svg>
);
const Ig = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" /></svg>
);
const Xt = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z" /></svg>
);
const Tg = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M21.4 4.3 18.3 19c-.2 1-.8 1.3-1.7.8l-4.6-3.4-2.2 2.1c-.3.3-.5.5-1 .5l.3-4.7 8.6-7.8c.4-.3-.1-.5-.6-.2L6.5 13 2 11.6c-1-.3-1-1 .2-1.5l17.7-6.8c.8-.3 1.6.2 1.5 1z" /></svg>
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

  const items: { key: string; label: string; icon: React.ReactNode; run: () => void }[] = [
    { key: "fb", label: "Facebook", icon: <Fb />, run: () => go(`https://www.facebook.com/sharer/sharer.php?u=${u}`) },
    { key: "wa", label: "WhatsApp", icon: <Wa />, run: () => go(`https://wa.me/?text=${u}`) },
    {
      key: "ig",
      label: "Instagram",
      icon: <Ig />,
      // Instagram has no link-share URL: use the phone's share sheet (Stories/DM), else copy + open Instagram.
      run: async () => {
        if (navigator.share) {
          try { await navigator.share({ title, url: PAGE }); } catch {}
          return;
        }
        try { await navigator.clipboard.writeText(PAGE); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {}
        go("https://www.instagram.com/");
      },
    },
    { key: "x", label: "X", icon: <Xt />, run: () => go(`https://x.com/intent/post?url=${u}`) },
    { key: "tg", label: "Telegram", icon: <Tg />, run: () => go(`https://t.me/share/url?url=${u}`) },
    {
      key: "copy",
      label: copied ? "დაკოპირდა" : "ბმული",
      icon: copied ? <Check size={18} className="text-green-400" /> : <Link2 size={18} />,
      run: async () => {
        try {
          await navigator.clipboard.writeText(PAGE);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {}
      },
    },
    ...(canNative
      ? [{ key: "more", label: "სხვა", icon: <MoreHorizontal size={20} />, run: async () => { try { await navigator.share({ title, url: PAGE }); } catch {} } }]
      : []),
  ];

  const ease = "transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)]";
  return (
    <div className="flex justify-center">
      <div ref={box} className={`inline-flex items-center rounded-full border border-white/10 bg-white/[0.03] p-1 ${ease}`}>
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "დახურვა" : "გააზიარე"}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-10 items-center rounded-full text-white/75 outline-none transition hover:text-white focus-visible:ring-1 focus-visible:ring-white/40"
        >
          <span className="flex h-10 w-10 items-center justify-center">
            <span className={`transition-transform duration-500 ${open ? "rotate-[135deg]" : ""}`}>
              {open ? <X size={17} className="-rotate-[135deg]" /> : <Share2 size={17} />}
            </span>
          </span>
          <span className={`overflow-hidden whitespace-nowrap text-[13px] tracking-wide ${ease} ${open ? "max-w-0 opacity-0" : "max-w-[120px] pr-4 opacity-100"}`}>
            გააზიარე
          </span>
        </button>
        <div className={`flex items-center overflow-hidden ${ease} ${open ? "max-w-[400px] opacity-100" : "max-w-0 opacity-0"}`}>
          <span className="mx-1 h-5 w-px flex-none bg-white/15" />
          {items.map((it, i) => (
            <button
              key={it.key}
              type="button"
              title={it.label}
              aria-label={it.label}
              tabIndex={open ? 0 : -1}
              onClick={it.run}
              style={{ transitionDelay: open ? `${80 + i * 45}ms` : "0ms" }}
              className={`flex h-10 w-9 flex-none items-center justify-center rounded-full text-white/80 md:w-10 outline-none transition-all duration-300 hover:bg-white/10 hover:text-white focus-visible:ring-1 focus-visible:ring-white/40 ${open ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0"}`}
            >
              {it.icon}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
