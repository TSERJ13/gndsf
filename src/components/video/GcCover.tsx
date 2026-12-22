import { Play, Trophy } from "lucide-react";

// The site's own Georgia Cup 2026 cover (partners, trophy, title). Sized in
// container units, so it fits a small archive card as well as the player.
export default function GcCover({ title, awards, play = true }: { title: string; awards: string; play?: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0d0507] text-white [container-type:size]">
      <div className="gc-bg" />
      <div className="gc-rays" />
      <div aria-hidden className="absolute left-1/2 top-[38%] h-[70cqh] w-[70cqh] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(224,185,95,.28),transparent)]" />
      <div className="absolute inset-[2.2cqw] rounded-[1.6cqw] border border-[#e0b95f]/35" />
      <div className="relative flex h-full flex-col items-center justify-between px-[5cqw] py-[5.5cqh] text-center">
        <div className="flex items-center justify-center gap-[4cqw]">
          {["/partners/gndsf.png", "/partners/ministry.png", "/partners/wdsf.png", "/partners/tbilisi.png"].map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" className="h-[7.5cqh] w-auto opacity-90" />
          ))}
        </div>
        <div className="flex flex-col items-center">
          <Trophy className="h-[11cqh] w-[11cqh] text-[#e0b95f] drop-shadow-[0_0_2cqw_rgba(224,185,95,.55)]" strokeWidth={1.4} />
          <div className="mt-[1.5cqh] flex items-baseline gap-[1.4cqw] leading-none">
            <span className="gc-silver text-[5.6cqw] font-black tracking-tight">{title}</span>
            <span className="cb-gold text-[6.4cqw] font-black">2026</span>
          </div>
          <div className="mt-[1.8cqh] flex items-center gap-[1.6cqw]">
            <span className="h-px w-[6cqw] bg-gradient-to-r from-transparent to-[#e0b95f]/70" />
            <span className="gc-silver text-[2.3cqw] font-bold">{awards}</span>
            <span className="h-px w-[6cqw] bg-gradient-to-l from-transparent to-[#e0b95f]/70" />
          </div>
        </div>
        <span className={`flex h-[17cqh] w-[17cqh] items-center justify-center rounded-full bg-white/95 text-[#8B1E0F] shadow-[0_1cqw_4cqw_rgba(224,185,95,.35)] ${play ? "" : "invisible"}`}>
          <Play className="ml-[0.6cqh] h-[7cqh] w-[7cqh]" fill="currentColor" />
        </span>
        <div className="text-[1.7cqw] font-semibold uppercase tracking-[0.22em] text-[#e0b95f]/85">19–20.12.2026 · Hualing Tbilisi</div>
      </div>
    </div>
  );
}
