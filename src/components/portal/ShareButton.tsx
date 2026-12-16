"use client";

import { Share } from "lucide-react";

// Shares a ready text (schedule + link): the phone's share sheet where there
// is one (WhatsApp, Viber, …), otherwise WhatsApp on the web.
export default function ShareButton({ text, title, label, className }: { text: string; title?: string; label?: string; className?: string }) {
  const go = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title, text });
        return;
      }
    } catch {
      return; // cancelled
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };
  return (
    <button type="button" onClick={go} aria-label={label ?? "გაზიარება"} className={className ?? "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F]/[0.08] text-[#8B1E0F] active:scale-95"}>
      {label ? (
        <>
          <Share size={16} />
          <span>{label}</span>
        </>
      ) : (
        <Share size={16} />
      )}
    </button>
  );
}
