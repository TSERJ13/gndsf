import { Play } from "lucide-react";

// Facebook does not allow this broadcast to be embedded (music rights), so the
// frame shows a branded card that opens the live on Facebook.
export default function FacebookPlayer({ url, title, cta, note }: { url: string; title: string; cta: string; note: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={title}
      className="group relative flex min-h-[260px] flex-col items-center justify-center gap-4 overflow-hidden bg-black px-5 py-10 text-center md:aspect-video md:min-h-0 md:gap-5"
    >
      <div className="gc-bg opacity-50" />
      <div className="pointer-events-none absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold tracking-wider text-white backdrop-blur">
        <span className="gc-dot gc-dot-live" />LIVE
      </div>
      <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#8B1E0F] shadow-[0_10px_40px_rgba(224,185,95,.35)] transition group-hover:scale-105 md:h-24 md:w-24">
        <Play size={30} className="ml-1" fill="currentColor" />
      </span>
      <span className="relative max-w-full rounded-full bg-gradient-to-b from-[#f0d58c] to-[#c99a3e] px-6 py-2.5 text-[14px] font-bold text-[#2a0d08] shadow-[0_8px_24px_rgba(224,185,95,.3)] transition group-hover:brightness-110 md:px-8 md:py-3 md:text-[16px]">{cta}</span>
      <span className="relative text-[12px] text-white/55 md:text-[13.5px]">{note}</span>
    </a>
  );
}
