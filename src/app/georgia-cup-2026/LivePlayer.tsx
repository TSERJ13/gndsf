"use client";

import { useEffect, useRef, useState } from "react";
import { Trophy, Maximize2, Minimize2, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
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
      {/* our own cover while loading or paused, in the site's Georgia Cup style */}
      <div className={`pointer-events-none absolute inset-0 z-[5] overflow-hidden bg-[#0d0507] text-white transition-opacity duration-500 [container-type:size] ${!started || !playing ? "opacity-100" : "opacity-0"}`}>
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
              <span className="gc-silver text-[5.6cqw] font-black tracking-tight">{t("საქართველოს თასი")}</span>
              <span className="cb-gold text-[6.4cqw] font-black">2026</span>
            </div>
            <div className="mt-[1.8cqh] flex items-center gap-[1.6cqw]">
              <span className="h-px w-[6cqw] bg-gradient-to-r from-transparent to-[#e0b95f]/70" />
              <span className="gc-silver text-[2.3cqw] font-bold">{t("წლის სპორტსმენის დაჯილდოვება")}</span>
              <span className="h-px w-[6cqw] bg-gradient-to-l from-transparent to-[#e0b95f]/70" />
            </div>
          </div>
          <span className="flex h-[17cqh] w-[17cqh] items-center justify-center rounded-full bg-white/95 text-[#8B1E0F] shadow-[0_1cqw_4cqw_rgba(224,185,95,.35)]">
            <Play className="ml-[0.6cqh] h-[7cqh] w-[7cqh]" fill="currentColor" />
          </span>
          <div className="text-[1.7cqw] font-semibold uppercase tracking-[0.22em] text-[#e0b95f]/85">19–20.12.2026 · Hualing Tbilisi</div>
        </div>
      </div>
      {/* our layer: clicks stay on the site (no jump to YouTube) */}
      <button type="button" onClick={toggle} aria-label={playing ? t("პაუზა") : t("ჩართვა")} className="absolute inset-0 z-10 cursor-pointer" />
      <div className={`pointer-events-none absolute left-3 top-3 z-20 items-center ${isFull || !started || !playing ? "hidden" : "inline-flex"} gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold tracking-wider text-white backdrop-blur`}>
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
