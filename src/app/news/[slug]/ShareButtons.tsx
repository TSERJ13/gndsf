"use client";

import { useState } from "react";

export default function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, color: "bg-[#1877f2]" },
    { name: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}`, color: "bg-[#229ed9]" },
    { name: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}`, color: "bg-[#25d366]" },
    { name: "X", href: `https://twitter.com/intent/tweet?url=${u}&text=${t}`, color: "bg-black" },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, color: "bg-[#0a66c2]" },
  ];
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("დააკოპირეთ ბმული:", url);
    }
  }
  async function nativeShare() {
    if (navigator.share) {
      try { await navigator.share({ title, url }); } catch { /* cancelled */ }
    } else copy();
  }
  return (
    <div className="mt-10 border-t border-gray-200 pt-6">
      <div className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-smoke">გაზიარება</div>
      <div className="flex flex-wrap gap-2">
        {links.map((l) => (
          <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer" className={`${l.color} rounded px-4 py-2 text-sm font-semibold text-white transition hover:opacity-85`}>
            {l.name}
          </a>
        ))}
        <button type="button" onClick={copy} className="rounded border border-gray-300 px-4 py-2 text-sm font-semibold transition hover:bg-gray-100">
          {copied ? "✓ დაკოპირდა" : "ბმულის კოპირება"}
        </button>
        <button type="button" onClick={nativeShare} className="rounded border border-gray-300 px-4 py-2 text-sm font-semibold transition hover:bg-gray-100 sm:hidden">
          სხვა…
        </button>
      </div>
    </div>
  );
}
