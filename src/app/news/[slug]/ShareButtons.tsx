"use client";

import { useState } from "react";

export default function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { name: "Telegram", href: `https://t.me/share/url?url=${u}&text=${t}` },
    { name: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
    { name: "X", href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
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
    <div className="mt-12 border-t border-gray-300 pt-6">
      <div className="mb-4 text-xs uppercase tracking-[0.25em] text-wine">გაზიარება</div>
      <div className="flex flex-wrap gap-2">
        {links.map((l) => (
          <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer" className="border border-gray-300 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-black transition-colors hover:border-wine hover:bg-wine hover:text-white">
            {l.name}
          </a>
        ))}
        <button type="button" onClick={copy} className="border border-gray-300 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-black transition-colors hover:border-wine hover:bg-wine hover:text-white">
          {copied ? "✓ დაკოპირდა" : "ბმულის კოპირება"}
        </button>
        <button type="button" onClick={nativeShare} className="border border-gray-300 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-black transition-colors hover:border-wine hover:bg-wine hover:text-white sm:hidden">
          სხვა…
        </button>
      </div>
    </div>
  );
}
