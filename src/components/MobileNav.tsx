"use client";

import { useState, useEffect, useTransition } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";

// Icon per section (stroke paths on a 24×24 grid).
const ICONS: Record<string, string> = {
  "/": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v5m0-8.5v.01",
  "/clubs": "M4 21V9l8-6 8 6v12M9 21v-6h6v6",
  "/contact": "M3 6h18v12H3V6Zm0 1 9 7 9-7",
  "/news": "M4 5h13v14H6a2 2 0 0 1-2-2V5Zm13 4h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5",
  "/athletes": "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 7 0 0 1 14 0m0-17.5a4 4 0 0 1 0 7M18 15a7 7 0 0 1 4 6",
  "/rankings": "M4 20v-7h5v7M9.5 20V5h5v15M15 20v-10h5v10M2 20h20",
  "/calendar": "M4 6h16v15H4V6Zm0 5h16M8 3v5m8-5v5",
  "/competitions": "M8 4h8v6a4 4 0 0 1-8 0V4Zm0 2H4v1a4 4 0 0 0 4 4m8-5h4v1a4 4 0 0 1-4 4m-4 3v4m-4 3h8",
  "/documents": "M6 3h8l5 5v13H6V3Zm8 0v5h5M9 13h6M9 17h6",
};
// Shown as a short list under the six main section tiles.
const SECONDARY = ["/", "/clubs", "/contact"];

function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const spinner = <span className="h-[22px] w-[22px] animate-spin rounded-full border-2 border-current border-r-transparent" />;

export default function MobileNav({
  items,
  isLoggedIn,
  dashboardHref,
}: {
  items: { href: string; label: string }[];
  isLoggedIn?: boolean;
  dashboardHref?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const [, startNav] = useTransition();
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // The menu stays open (showing which item was tapped) until the new page is ready,
  // then closes: no flash of the old page and no jump afterwards.
  useEffect(() => {
    setPending(null);
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => { setPending(null); setOpen(false); }, 8000);
    return () => clearTimeout(id);
  }, [pending]);

  const go = (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (href === pathname) { setOpen(false); return; }
    if (pending) return;
    setPending(href);
    startNav(() => router.push(href));
  };

  // Prevent scrolling when mobile menu is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => { document.body.style.overflow = "unset"; };
  }, [open]);

  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  const main = items.filter((n) => !SECONDARY.includes(n.href));
  const secondary = items.filter((n) => SECONDARY.includes(n.href));
  const dim = (href: string) => (pending && pending !== href ? "opacity-40" : "");
  const dash = dashboardHref || "/athlete";

  return (
    <div className="lg:hidden">
      <button
        onClick={() => setOpen(true)}
        aria-label={t("მენიუ")}
        className="flex h-10 w-10 items-center justify-center text-black hover:text-[#B83A14] transition-colors"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      {mounted && open && createPortal(
        <div role="dialog" aria-modal="true" aria-label={t("მენიუ")} className="fixed inset-0 z-[100] flex flex-col bg-[#faf8f7]">
          {/* header: runs under the status bar */}
          <div className="bg-gradient-to-br from-[#4A0E05] via-[#8B1E0F] to-[#6d1509] text-white" style={{ paddingTop: "env(safe-area-inset-top)" }}>
            <div className="flex h-[68px] items-center justify-between px-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white">
                  <Image src="/brand/logo.png" alt="" width={32} height={32} />
                </span>
                <span className="text-lg font-bold tracking-[0.18em]">GNDSF</span>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label={t("დახურვა")}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25"
              >
                <Icon d="M6 6l12 12M18 6L6 18" />
              </button>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-4 pt-4 pb-4">
            <ul className="grid grid-cols-2 gap-2.5">
              {main.map((n) => {
                const on = isActive(n.href) || pending === n.href;
                return (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      onClick={(e) => go(e, n.href)}
                      aria-current={isActive(n.href) ? "page" : undefined}
                      className={`flex h-[84px] flex-col items-center justify-center gap-2 rounded-2xl border px-2 text-center transition active:scale-[0.97] ${
                        on ? "border-transparent bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] text-white shadow-md" : "border-neutral-200 bg-white text-[#8B1E0F] shadow-sm"
                      } ${dim(n.href)}`}
                    >
                      {pending === n.href ? spinner : <Icon d={ICONS[n.href] ?? ICONS["/"]} />}
                      <span className={`text-[12px] font-bold uppercase leading-tight tracking-wide ${on ? "text-white" : "text-neutral-900"}`}>{n.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <ul className="mt-3 divide-y divide-neutral-100 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
              {secondary.map((n) => (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    onClick={(e) => go(e, n.href)}
                    aria-current={isActive(n.href) ? "page" : undefined}
                    className={`flex h-[52px] items-center gap-3 px-4 transition-colors active:bg-neutral-100 ${isActive(n.href) ? "bg-[#8B1E0F]/5" : ""} ${dim(n.href)}`}
                  >
                    <span className="text-[#8B1E0F]">{pending === n.href ? spinner : <Icon d={ICONS[n.href]} size={20} />}</span>
                    <span className={`flex-1 text-[13px] font-bold uppercase tracking-wide ${isActive(n.href) ? "text-[#8B1E0F]" : "text-neutral-900"}`}>{n.label}</span>
                    <span className="text-neutral-300"><Icon d="M9 18l6-6-6-6" size={18} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* account actions stay at the bottom, within thumb reach */}
          <div className="border-t border-neutral-200 bg-white px-4 pt-3" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
            {isLoggedIn ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href={dash}
                  onClick={(e) => go(e, dash)}
                  className="flex h-12 items-center justify-center rounded-xl bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] text-[13px] font-bold uppercase tracking-wide text-white"
                >
                  {t("კაბინეტი")}
                </Link>
                <form action="/api/logout" method="post">
                  <button type="submit" className="h-12 w-full rounded-xl border border-neutral-300 text-[13px] font-bold uppercase tracking-wide text-neutral-600">
                    {t("გასვლა")}
                  </button>
                </form>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={(e) => go(e, "/login")}
                className="flex h-12 items-center justify-center rounded-xl bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] text-[14px] font-bold uppercase tracking-wide text-white shadow-sm"
              >
                {t("შესვლა")}
              </Link>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
