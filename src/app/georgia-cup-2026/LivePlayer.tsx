"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useT } from "@/lib/i18n/client";

type YTPlayer = { playVideo(): void; pauseVideo(): void; mute(): void; unMute(): void; destroy(): void };
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: unknown) => YTPlayer; PlayerState: { PLAYING: number } };
    onYouTubeIframeAPIReady?: () => void;
  }
}

// The broadcast in our own frame: YouTube's controls, title bar, related
// videos and annotations are switched off and our controls sit on top, so it
// looks like the site's player. (YouTube keeps a small mark of its own; ads
// depend on the channel's monetisation settings.)
export default function LivePlayer({ id, title, live = true }: { id: string; title: string; live?: boolean }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const make = () => {
      if (!host.current || !window.YT) return;
      player.current = new window.YT.Player(host.current, {
        videoId: id,
        host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, fs: 0, modestbranding: 1 },
        events: {
          onReady: () => setReady(true),
          onStateChange: (e: { data: number }) => setPlaying(e.data === window.YT!.PlayerState.PLAYING),
        },
      });
    };
    if (window.YT?.Player) make();
    else {
      window.onYouTubeIframeAPIReady = make;
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const s = document.createElement("script");
        s.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(s);
      }
    }
    return () => player.current?.destroy();
  }, [id]);

  const toggle = () => (playing ? player.current?.pauseVideo() : player.current?.playVideo());
  const sound = () => {
    if (muted) player.current?.unMute();
    else player.current?.mute();
    setMuted(!muted);
  };
  const full = () => {
    const el = box.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
    else el.webkitRequestFullscreen?.();
  };
  const btn = "flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75";

  return (
    <div ref={box} className="group relative aspect-video overflow-hidden bg-black" aria-label={title}>
      <div className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full">
        <div ref={host} />
      </div>
      {/* our layer: clicks stay on the site (no jump to YouTube) */}
      <button type="button" onClick={toggle} aria-label={playing ? t("პაუზა") : t("ჩართვა")} className="absolute inset-0 z-10 cursor-pointer" />
      <div className="pointer-events-none absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold tracking-wider text-white backdrop-blur">
        {live ? <><span className="gc-dot gc-dot-live" />LIVE</> : t("ჩანაწერი")}
      </div>
      {muted && ready && (
        <button type="button" onClick={sound} className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white px-4 py-2 text-[13.5px] font-bold text-[#8B1E0F] shadow-lg">
          <span className="inline-flex items-center gap-2"><VolumeX size={17} />{t("ხმის ჩართვა")}</span>
        </button>
      )}
      <div className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-2 bg-gradient-to-t from-black/70 to-transparent p-3 opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
        <button type="button" onClick={toggle} aria-label={playing ? t("პაუზა") : t("ჩართვა")} className={btn}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
        <button type="button" onClick={sound} aria-label={t("ხმა")} className={btn}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
        <span className="ml-auto" />
        <button type="button" onClick={full} aria-label={t("სრულ ეკრანზე")} className={btn}><Maximize2 size={17} /></button>
      </div>
    </div>
  );
}
