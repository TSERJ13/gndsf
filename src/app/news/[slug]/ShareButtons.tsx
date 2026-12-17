"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";

export default function ShareButtons({ url, title }: { url: string; title: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const tt = encodeURIComponent(title);
  const links = [
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, icon: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /> },
    { name: "Telegram", href: `https://t.me/share/url?url=${u}&text=${tt}`, icon: <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" /> },
    { name: "WhatsApp", href: `https://wa.me/?text=${tt}%20${u}`, icon: <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /> },
    { name: "X", href: `https://twitter.com/intent/tweet?url=${u}&text=${tt}`, icon: <path d="M4 4l16 16M20 4 4 20" /> },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, icon: <><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" /></> },
  ];
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // older browsers: copy through a hidden field
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* nothing */ }
      ta.remove();
    }
  }
  async function nativeShare() {
    if (navigator.share) {
      try { await navigator.share({ title, url }); } catch { /* cancelled */ }
    } else copy();
  }
  const circle =
    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#B83A14] text-[#B83A14] transition-colors hover:bg-[#B83A14] hover:text-white";
  const svg = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <div className="mt-12 border-t border-gray-200 pt-8">
      <div className="mb-4 text-[12px] font-bold uppercase tracking-widest text-[#B83A14]">{t("გაზიარება")}</div>
      <div className="flex flex-nowrap items-center gap-2 sm:gap-3">
        {links.map((l) => (
          <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.name} title={l.name} className={circle}>
            <svg {...svg}>{l.icon}</svg>
          </a>
        ))}
        <button type="button" onClick={copy} aria-label={t("ბმულის კოპირება")} title={t("ბმულის კოპირება")} className={circle}>
          <svg {...svg}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
        </button>
        <button type="button" onClick={nativeShare} aria-label={t("სხვა")} title={t("სხვა")} className={`${circle} sm:hidden`}>
          <svg {...svg}><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></svg>
        </button>
      </div>
      {copied && <div className="mt-3 text-[12px] font-bold uppercase tracking-widest text-gray-500">{t("✓ დაკოპირდა")}</div>}
    </div>
  );
}
