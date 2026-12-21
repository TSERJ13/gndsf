"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { useT } from "@/lib/i18n/client";

type YTPlayer = { getPlayerState?(): number; playVideo(): void; pauseVideo(): void; mute(): void; unMute(): void; destroy(): void; getCurrentTime(): number; getDuration(): number; seekTo(s: number, allow: boolean): void; setPlaybackQuality?(q: string): void };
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
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(true);
  const [ready, setReady] = useState(false);
  const [realFull, setRealFull] = useState(false);
  // CSS full screen: used where the Fullscreen API is missing (iPhone) and when
  // a phone is turned sideways, so the video fills the landscape screen.
  const [pseudo, setPseudo] = useState(false);
  const isFull = realFull || pseudo;
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);

  // the recording's position, for the seek bar
  useEffect(() => {
    if (live || !ready) return;
    const tick = () => {
      const p = player.current;
      if (!p?.getDuration) return;
      setDur(p.getDuration() || 0);
      setTime(p.getCurrentTime() || 0);
    };
    tick();
    const h = window.setInterval(tick, 500);
    return () => window.clearInterval(h);
  }, [live, ready]);

  useEffect(() => {
    const on = () => setRealFull(!!(document.fullscreenElement ?? (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement));
    document.addEventListener("fullscreenchange", on);
    document.addEventListener("webkitfullscreenchange", on);
    return () => {
      document.removeEventListener("fullscreenchange", on);
      document.removeEventListener("webkitfullscreenchange", on);
    };
  }, []);

  // phone turned sideways: fill the screen; back upright: normal again
  useEffect(() => {
    const mq = window.matchMedia("(orientation: landscape) and (max-height: 560px) and (pointer: coarse)");
    const on = () => setPseudo(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // keep the page from scrolling behind the full-screen video
  useEffect(() => {
    if (!pseudo) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    html.dataset.videoFull = "1"; // globals.css: lift the page's transforms so the video covers the screen
    return () => {
      html.style.overflow = prev;
      delete html.dataset.videoFull;
    };
  }, [pseudo]);

  useEffect(() => {
    const make = () => {
      if (!host.current || !window.YT) return;
      player.current = new window.YT.Player(host.current, {
        videoId: id,
        host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, fs: 0, modestbranding: 1, vq: "hd1080" },
        events: {
          onReady: (e: { target: YTPlayer }) => {
            // ask for the highest quality; YouTube still adapts to the connection
            try { e.target.setPlaybackQuality?.("hd1080"); } catch {}
            setReady(true);
          },
          onStateChange: (e: { data: number }) => {
            const on = e.data === window.YT!.PlayerState.PLAYING;
            setPlaying(on);
            if (on) setStarted(true);
          },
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
    const el = box.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    if (!el) return;
    const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (pseudo) return setPseudo(false);
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (d.webkitFullscreenElement) return d.webkitExitFullscreen?.();
    // iPhone has no full screen for page elements: asking for it hands the
    // video to iOS's own player (YouTube title, logo, no seek bar). Use ours.
    const dd = document as Document & { webkitFullscreenEnabled?: boolean };
    const can = document.fullscreenEnabled || dd.webkitFullscreenEnabled;
    const req = can ? el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el) : undefined;
    if (!req) return setPseudo(true);
    Promise.resolve(req())
      // phones: turn the video sideways (Android; iPhone ignores this)
      .then(() => o?.lock?.("landscape").catch(() => {}))
      .catch(() => setPseudo(true));
  };
  const seek = (sec: number) => {
    const to = Math.max(0, Math.min(dur || sec, sec));
    player.current?.seekTo(to, true);
    setTime(to);
  };
  const fmt = (x: number) => {
    const v = Math.max(0, Math.floor(x));
    const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), s = v % 60;
    return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s).padStart(2, "0")}`;
  };
  const shown = drag ?? time;
  const btn = "flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/75";

  return (
    <div
      ref={box}
      className={`group overflow-hidden bg-black ${pseudo ? "fixed inset-0 z-[400] h-[100dvh] w-screen" : realFull ? "relative h-full w-full" : "relative aspect-video"}`}
      aria-label={title}
    >
      {/* drawn at twice the size and scaled down, so YouTube serves HD on phones too */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute left-0 top-0 h-[200%] w-[200%] origin-top-left scale-50 [&>iframe]:h-full [&>iframe]:w-full">
          <div ref={host} />
        </div>
      </div>
      {/* our cover while loading, paused or finished: the video's own thumbnail
          (the tournament poster) instead of YouTube's title, logo and suggestions */}
      <div className={`pointer-events-none absolute inset-0 z-[5] flex items-center justify-center bg-[#050203] transition-opacity duration-500 ${!started || !playing ? "opacity-100" : "opacity-0"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`}
          onError={(e) => { const i = e.currentTarget; if (!i.src.includes("hqdefault")) i.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; }}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-black/25" />
        <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-[#8B1E0F] shadow-[0_10px_40px_rgba(0,0,0,.45)] md:h-20 md:w-20">
          <Play size={30} className="ml-1" fill="currentColor" />
        </span>
      </div>
      {/* our layer: clicks stay on the site (no jump to YouTube) */}
      <button type="button" onClick={toggle} aria-label={playing ? t("პაუზა") : t("ჩართვა")} className="absolute inset-0 z-10 cursor-pointer" />
      <div className={`pointer-events-none absolute left-3 top-3 z-20 items-center ${isFull ? "hidden" : "inline-flex"} gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold tracking-wider text-white backdrop-blur`}>
        {live ? <><span className="gc-dot gc-dot-live" />LIVE</> : t("ჩანაწერი")}
      </div>
      {muted && ready && (
        <button type="button" onClick={sound} className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white px-4 py-2 text-[13.5px] font-bold text-[#8B1E0F] shadow-lg">
          <span className="inline-flex items-center gap-2"><VolumeX size={17} />{t("ხმის ჩართვა")}</span>
        </button>
      )}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/75 to-transparent px-3 pt-6 opacity-100 transition md:opacity-0 md:group-hover:opacity-100 ${isFull ? "pb-[max(12px,env(safe-area-inset-bottom))] pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))]" : "pb-3"}`}
      >
        {!live && dur > 0 && (
          <div className="mb-1.5 flex items-center gap-2.5 text-[11.5px] font-semibold tabular-nums text-white/90">
            <span className="w-12 text-right">{fmt(shown)}</span>
            <input
              type="range"
              min={0}
              max={dur}
              step={1}
              value={shown}
              aria-label={t("გადახვევა")}
              onChange={(e) => setDrag(Number(e.target.value))}
              onPointerUp={(e) => { seek(Number((e.target as HTMLInputElement).value)); setDrag(null); }}
              onKeyUp={(e) => { seek(Number((e.target as HTMLInputElement).value)); setDrag(null); }}
              onTouchEnd={(e) => { seek(Number((e.target as HTMLInputElement).value)); setDrag(null); }}
              className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#e0b95f]"
              style={{ background: `linear-gradient(to right, #e0b95f ${(shown / dur) * 100}%, rgba(255,255,255,.3) ${(shown / dur) * 100}%)`, borderRadius: 9999, appearance: "none", WebkitAppearance: "none" }}
            />
            <span className="w-12">{fmt(dur)}</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          {!live && <button type="button" onClick={() => seek(time - 10)} aria-label={t("10 წამით უკან")} className={btn}><RotateCcw size={17} /></button>}
          <button type="button" onClick={toggle} aria-label={playing ? t("პაუზა") : t("ჩართვა")} className={btn}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
          {!live && <button type="button" onClick={() => seek(time + 10)} aria-label={t("10 წამით წინ")} className={btn}><RotateCw size={17} /></button>}
          <button type="button" onClick={sound} aria-label={t("ხმა")} className={btn}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
          <span className="ml-auto" />
          <button type="button" onClick={full} aria-label={t("სრულ ეკრანზე")} className={btn}>{isFull ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
        </div>
      </div>
    </div>
  );
}
