"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

export type CarouselNews = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  coverUrl: string | null;
  hasVideo?: boolean;
  date: string;
};


function FadeImg({ src, alt, eager }: { src: string; alt: string; eager: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setReady(true);
  }, []);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      {...(eager ? { fetchPriority: "high" as const } : {})}
      onLoad={() => setReady(true)}
      onError={() => setReady(true)}
      className={`h-full w-full object-cover object-[50%_62%] transition-[opacity,transform] duration-700 group-hover:scale-105 ${ready ? "opacity-100" : "opacity-0"}`}
    />
  );
}

// The small tag next to "news": the start of the short announcement, cut only between words
// so it never ends in half a word ("19 და 20 დ").
function pillText(s: string, max = 12) {
  const t = s.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1);
  const sp = cut.lastIndexOf(" ");
  return (sp > 0 ? cut.slice(0, sp) : t.slice(0, max)).replace(/[\s,.;:–-]+$/, "");
}

export default function NewsCarousel({ items }: { items: CarouselNews[] }) {
  const t = useT();
  const [idx, setIdx] = useState(0);
  const [perView, setPerView] = useState(1);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const upd = () => setPerView(mq.matches ? 2 : 1);
    upd();
    mq.addEventListener("change", upd);
    return () => mq.removeEventListener("change", upd);
  }, []);

  const maxIdx = Math.max(0, items.length - perView);
  const cur = Math.min(idx, maxIdx);
  const go = (d: number) => setIdx(Math.max(0, Math.min(maxIdx, cur + d)));
  const arrow =
    "flex h-10 w-10 items-center justify-center btn-red rounded-full text-white transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-30 disabled:hover:opacity-30";

  return (
    <>
      <div
        className="overflow-hidden"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        <div
          className="-mx-4 flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${cur * (100 / perView)}%)` }}
        >
          {items.map((n, i) => (
            <div key={n.id} className="w-full shrink-0 px-4 md:w-1/2">
              <article
                className="group hover-lift flex h-full flex-col overflow-hidden border border-gray-100 bg-white shadow-sm"
              >
                <Link href={`/news/${n.slug}`} className="flex flex-1 flex-col">
                  <div className={`${n.coverUrl ? "skeleton" : "bg-gray-50"} relative aspect-[16/9] w-full overflow-hidden`}>
                    {n.coverUrl ? (
                  <FadeImg src={n.coverUrl} alt={n.title} eager={i < 2} />
                ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src="/brand/logo.png" alt="GNDSF" width={100} height={100} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-10 grayscale" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-6 md:p-8">
                    <h2 className="mb-6 line-clamp-3 text-[22px] font-light leading-tight text-black md:text-[26px]">{n.title}</h2>
                    <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                      <span className="tnum shrink-0 text-[15px] font-bold text-black">{n.date}</span>
                      <div className="flex min-w-0 flex-nowrap justify-end gap-1.5 md:gap-2">
                        <span className="shrink-0 rounded-full bg-[#f4f4f4] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#555] md:px-4 md:tracking-wider">news</span>
                        {n.excerpt && (
                          <span className="min-w-0 truncate rounded-full bg-[#f4f4f4] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#555] md:px-4 md:tracking-wider">
                            {pillText(n.excerpt)}
                          </span>
                        )}
                        {n.hasVideo && (
                          <span aria-label="video" className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#f4f4f4] px-[11px] py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#555] md:px-4 md:tracking-wider">
                            <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" /></svg>
                            <span className="hidden md:inline">video</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              </article>
            </div>
          ))}
        </div>
        {items.length === 0 && (
          <p className="text-center text-center text-sm font-medium text-gray-400">{t("სიახლეები მალე დაემატება.")}</p>
        )}
      </div>

      <div className="mt-12 flex items-center justify-between border-t border-gray-100 pt-8">
        <Link
          href="/news"
          className="flex items-center gap-2 text-[14px] font-bold uppercase tracking-widest text-black transition-colors hover:text-[#B83A14]"
        >
          {t("ყველა სიახლე")}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </Link>
        {maxIdx > 0 && (
          <div className="flex gap-3">
            <button type="button" aria-label={t("წინა")} disabled={cur === 0} onClick={() => go(-1)} className={arrow}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            </button>
            <button type="button" aria-label={t("შემდეგი")} disabled={cur >= maxIdx} onClick={() => go(1)} className={arrow}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          </div>
        )}
      </div>
    </>
  );
}
