"use client";

import Link from "next/link";
import { useState } from "react";

export type CarouselNews = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  coverUrl: string | null;
  date: string;
};

const PER_PAGE = 2;

export default function NewsCarousel({ items }: { items: CarouselNews[] }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / PER_PAGE));
  const shown = items.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const arrow =
    "flex h-10 w-10 items-center justify-center rounded-full bg-[#B83A14] text-white transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-30 disabled:hover:opacity-30";

  return (
    <>
      <div className="grid gap-8 md:grid-cols-2">
        {shown.map((n) => (
          <article
            key={n.id}
            className="group hover-lift flex flex-col overflow-hidden border border-gray-100 bg-white shadow-sm"
          >
            <Link href={`/news/${n.slug}`} className="block flex-1">
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-gray-50">
                {n.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={n.coverUrl}
                    alt={n.title}
                    className="h-full w-full object-cover object-[50%_62%] transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/brand/logo.png" alt="GNDSF" width={100} height={100} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-10 grayscale" />
                )}
              </div>
              <div className="flex flex-1 flex-col p-6 md:p-8">
                <h2 className="mb-6 text-[22px] font-light leading-tight text-black md:text-[26px]">{n.title}</h2>
                <div className="mt-auto flex items-center justify-between pt-4">
                  <span className="tnum text-[15px] font-bold text-black">{n.date}</span>
                  <div className="flex gap-2">
                    <span className="rounded-full bg-[#f4f4f4] px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#555]">news</span>
                    {n.excerpt && (
                      <span className="rounded-full bg-[#f4f4f4] px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#555]">
                        {n.excerpt.substring(0, 10)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </Link>
          </article>
        ))}
        {items.length === 0 && (
          <p className="col-span-full text-center text-sm font-medium text-gray-400">სიახლეები მალე დაემატება.</p>
        )}
      </div>

      <div className="mt-12 flex items-center justify-between border-t border-gray-100 pt-8">
        <Link
          href="/news"
          className="flex items-center gap-2 text-[14px] font-bold uppercase tracking-widest text-black transition-colors hover:text-[#B83A14]"
        >
          ყველა სიახლე
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </Link>
        {pages > 1 && (
          <div className="flex gap-3">
            <button type="button" aria-label="წინა" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className={arrow}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            </button>
            <button type="button" aria-label="შემდეგი" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className={arrow}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          </div>
        )}
      </div>
    </>
  );
}
