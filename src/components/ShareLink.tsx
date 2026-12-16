"use client";

import { Share } from "lucide-react";

// Shares the current page's link (share sheet on phones, WhatsApp otherwise).
export default function ShareLink({ title }: { title: string }) {
  return (
    <button
      type="button"
      onClick={async () => {
        const url = window.location.href;
        try {
          if (navigator.share) return void (await navigator.share({ title, url }));
        } catch {
          return;
        }
        window.open(`https://wa.me/?text=${encodeURIComponent(url)}`, "_blank", "noopener");
      }}
      className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#8B1E0F] py-3.5 text-[15px] font-bold text-white active:scale-[0.99]"
    >
      <Share size={18} />
      გაზიარება
    </button>
  );
}
