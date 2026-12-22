"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import GcCover from "@/components/video/GcCover";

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
export default function LivePlayer({ id, title, live = true, cover }: { id: string; title: string; live?: boolean; cover?: React.ReactNode }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const wantPlay = useRef(false);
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
            // start muted (browsers allow that without a tap); a tap made while loading plays now
            try { e.target.mute(); e.target.playVideo(); } catch {}
            if (wantPlay.current) e.target.playVideo();
            setReady(true);
            setFailed(false);
          },
          // 2 bad id, 100 removed or private, 101/150 owner blocks embedding; others (e.g. 5) can pass
          onError: (e: { data: number }) => {
            if ([2, 100, 101, 150].includes(e.data)) setFailed(true);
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

  const toggle = () => {
    if (!ready) {
      wantPlay.current = true; // still loading: play as soon as it is ready
      return;
    }
    if (playing) player.current?.pauseVideo();
    else player.current?.playVideo();
  };

  // nothing after 15 s: offer YouTube instead of a cover that never starts
  useEffect(() => {
    if (ready) return;
    const h = window.setTimeout(() => setFailed(true), 15000);
    return () => window.clearTimeout(h);
  }, [ready]);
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
      {/* our own cover while loading or paused: the given one, else the Georgia Cup cover */}
      <div className={`pointer-events-none absolute inset-0 z-[5] transition-opacity duration-500 ${!started || !playing ? "opacity-100" : "opacity-0"}`}>
        {cover ?? <GcCover title={t("საქართველოს თასი")} awards={t("წლის სპორტსმენის დაჯილდოვება")} />}
      </div>
      {failed && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/70 px-6 text-center text-white backdrop-blur-sm">
          <p className="text-[14px] text-white/85 md:text-[16px]">{t("ვიდეო აქ ვერ ჩაიტვირთა.")}</p>
          <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-[#8B1E0F] shadow-lg">
            {t("YouTube-ზე ნახვა")}
          </a>
        </div>
      )}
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
        className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/75 to-transparent px-3 pt-6 opacity-100 transition ${playing ? "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100" : ""} ${isFull ? "pb-[max(12px,env(safe-area-inset-bottom))] pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))]" : "pb-3"}`}
      >
        {!live && (
          <div className="mb-1.5 flex items-center gap-2.5 text-[11.5px] font-semibold tabular-nums text-white/90">
            <span className="w-12 text-right">{fmt(shown)}</span>
            <input
              type="range"
              min={0}
              max={dur || 1}
              disabled={!dur}
              step={1}
              value={shown}
              aria-label={t("გადახვევა")}
              onChange={(e) => setDrag(Number(e.target.value))}
              onPointerUp={(e) => { seek(Number((e.target as HTMLInputElement).value)); setDrag(null); }}
              onKeyUp={(e) => { seek(Number((e.target as HTMLInputElement).value)); setDrag(null); }}
              onTouchEnd={(e) => { seek(Number((e.target as HTMLInputElement).value)); setDrag(null); }}
              className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#e0b95f]"
              style={{ background: `linear-gradient(to right, #e0b95f ${dur ? (shown / dur) * 100 : 0}%, rgba(255,255,255,.3) ${dur ? (shown / dur) * 100 : 0}%)`, borderRadius: 9999, appearance: "none", WebkitAppearance: "none" }}
            />
            <span className="w-12">{dur ? fmt(dur) : "--:--"}</span>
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
