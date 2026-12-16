"use client";

import { useState } from "react";
import { Check, Link2, Share } from "lucide-react";

// Quiet share row for the live page: Facebook, WhatsApp, Viber, copy, more.
export default function LiveShare({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => (typeof window !== "undefined" ? window.location.href.split("?")[0] : "https://gndsf.ge/georgia-cup-2026");
  const open = (href: string) => window.open(href, "_blank", "noopener");
  const b = "flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/85 transition hover:bg-white/[0.12]";
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/40">გააზიარე</div>
      <div className="flex items-center gap-2.5">
        <button type="button" aria-label="Facebook" className={b} onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5H16.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3z" /></svg>
        </button>
        <button type="button" aria-label="WhatsApp" className={b} onClick={() => open(`https://wa.me/?text=${encodeURIComponent(url())}`)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zm0 16.4a7.4 7.4 0 0 1-3.8-1l-.3-.2-2.7.7.7-2.6-.2-.3A7.4 7.4 0 1 1 12 19.4zm4-5.5c-.2-.1-1.3-.7-1.5-.7s-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6 6 0 0 1-3-2.6c-.2-.4.2-.4.6-1.2.1-.1 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.4c-.2 0-.4.1-.6.3s-.8.8-.8 1.9.8 2.2.9 2.4a8.5 8.5 0 0 0 3.3 2.9c1.2.5 1.7.6 2.3.5.4-.1 1.3-.5 1.4-1s.2-1 .1-1.1l-.4-.2z" /></svg>
        </button>
        <button type="button" aria-label="Viber" className={b} onClick={() => (window.location.href = `viber://forward?text=${encodeURIComponent(url())}`)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M11.9 2C7 2 3.6 3.8 3.2 9.6c-.2 3.3.4 6.3 3 7.9v3.3c0 .4.5.6.8.3l2.4-2.6c.9.1 1.7.1 2.6.1 4.9 0 8.4-1.8 8.8-7.6.4-6.3-2.8-9-8.9-9zm4.6 12.4c-.5.8-1.4 1.6-2.4 1.3-2.5-.8-5.4-3.7-6.2-6.2-.3-1 .5-1.9 1.3-2.4.4-.2.9-.1 1.1.2l.9 1.3c.2.3.2.8-.1 1.1l-.4.4c.4 1.4 1.7 2.7 3.1 3.1l.4-.4c.3-.3.8-.3 1.1-.1l1.3.9c.3.2.4.7.2 1.1z" /></svg>
        </button>
        <button
          type="button"
          aria-label="ბმულის კოპირება"
          className={b}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url());
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            } catch {}
          }}
        >
          {copied ? <Check size={18} className="text-green-400" /> : <Link2 size={18} />}
        </button>
        <button
          type="button"
          aria-label="სხვა"
          className={b}
          onClick={async () => {
            try {
              if (navigator.share) await navigator.share({ title, url: url() });
            } catch {}
          }}
        >
          <Share size={17} />
        </button>
      </div>
      {copied && <div className="text-[12px] text-green-400">ბმული დაკოპირდა</div>}
    </div>
  );
}
