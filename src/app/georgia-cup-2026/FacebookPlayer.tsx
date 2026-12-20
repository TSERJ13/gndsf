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
      className="group relative flex aspect-video min-h-[240px] flex-col items-center justify-center gap-4 overflow-hidden bg-black px-4 text-center"
    >
      <div className="gc-bg opacity-50" />
      <div className="pointer-events-none absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold tracking-wider text-white backdrop-blur">
        <span className="gc-dot gc-dot-live" />LIVE
      </div>
      <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white text-[#8B1E0F] shadow-[0_10px_40px_rgba(224,185,95,.35)] transition group-hover:scale-105 md:h-24 md:w-24">
        <Play size={38} className="ml-1" fill="currentColor" />
      </span>
      <span className="relative rounded-full bg-[#1877F2] px-6 py-3 text-[15px] font-bold text-white shadow-lg transition group-hover:bg-[#166fe0] md:text-[17px]">{cta}</span>
      <span className="relative text-[12.5px] text-white/60 md:text-[13.5px]">{note}</span>
    </a>
  );
}
