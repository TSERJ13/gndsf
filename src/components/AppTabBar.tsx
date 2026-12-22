"use client";

// Bottom tab bar for phones and the GNDSF app:
//   მთავარი · კალენდარი · ● (cabinet / sign-in) · რეიტინგი · მეტი
// "მეტი" slides a sheet up from the bottom with every other section.
// Hidden from lg up (the desktop header has the full menu) and in the
// back-office (/portal has its own menu).
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";

const P: Record<string, React.ReactNode> = {
  home: <path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  rating: <path d="M4 20V10m6 10V4m6 16v-7m4 7H2" />,
  more: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  trophy: <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />,
  athletes: <path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 7 0 0 1 14 0m0-17.5a4 4 0 0 1 0 7M18 15a7 7 0 0 1 4 6" />,
  clubs: <path d="M4 21V9l8-6 8 6v12M9 21v-6h6v6" />,
  seminars: <path d="M12 4 2 9l10 5 10-5zM6 11v5c3 2.2 9 2.2 12 0v-5" />,
  news: <path d="M4 5h13v14H6a2 2 0 0 1-2-2V5Zm13 4h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5" />,
  video: <path d="M3 6h13v12H3V6Zm13 4 5-3v10l-5-3" />,
  docs: <path d="M6 3h8l5 5v13H6V3Zm8 0v5h5M9 13h6M9 17h6" />,
  contact: <path d="M3 6h18v12H3V6Zm0 1 9 7 9-7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  info: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v5m0-8.5v.01" />,
  logout: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
};
export const Icon = ({ name, size = 24, bold = false }: { name: string; size?: number; bold?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={bold ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {P[name]}
  </svg>
);

// One list, most-used first. The last tile depends on who is signed in.
const ITEMS = [
  { href: "/competitions", label: "შედეგები", icon: "trophy" },
  { href: "/athletes", label: "ათლეტები", icon: "athletes" },
  { href: "/news", label: "სიახლეები", icon: "news" },
  { href: "/videos", label: "ვიდეო არქივი", icon: "video" },
  { href: "/clubs", label: "კლუბები", icon: "clubs" },
  { href: "/seminars", label: "სემინარები", icon: "seminars" },
  { href: "/documents", label: "დოკუმენტები", icon: "docs" },
  { href: "/contact", label: "კონტაქტი", icon: "contact" },
  { href: "/terms", label: "წესები და პირობები", icon: "docs" },
];

const under = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

export default function AppTabBar({ isLoggedIn, dashboardHref, role }: { isLoggedIn: boolean; dashboardHref: string; role?: string }) {
  const t = useT();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (path.startsWith("/portal")) return null;

  const cabinetHref = isLoggedIn ? dashboardHref : "/login";
  const cabinetOn = ["/login", "/cabinet", "/athlete"].some((h) => under(path, h));
  // A studio also gets a shortcut to its own page.
  const extra = role === "CLUB_MANAGER" ? { href: "/portal/settings", label: "ჩემი სტუდია", icon: "clubs" } : null;
  const items = extra ? [...ITEMS, extra] : ITEMS;
  const moreOn = open || items.some((i) => under(path, i.href));

  const tab = (href: string, label: string, icon: string) => {
    const on = !open && under(path, href);
    return (
      <Link href={href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined} className={`flex flex-1 flex-col items-center gap-1 pb-1 pt-2 text-[10.5px] font-bold ${on ? "text-[#8B1E0F]" : "text-neutral-500"}`}>
        <Icon name={icon} bold={on} />
        {t(label)}
      </Link>
    );
  };

  return (
    <div className="lg:hidden" translate="no" data-tabbar>
      {/* "მეტი" sheet */}
      <div
        className={`fixed inset-x-0 bottom-0 top-[calc(80px+env(safe-area-inset-top))] z-[55] bg-black/45 transition-opacity duration-200 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("მენიუ")}
        className={`fixed inset-x-0 bottom-0 z-[56] max-h-[calc(100dvh-80px-env(safe-area-inset-top))] overflow-y-auto rounded-t-[22px] bg-white px-4 pt-2 shadow-[0_-10px_30px_rgba(0,0,0,0.12)] transition-[transform,visibility] duration-300 ease-out pb-[calc(84px+env(safe-area-inset-bottom))] ${open ? "visible translate-y-0" : "invisible translate-y-full"}`}
      >
        <div className="mx-auto mb-1 h-[5px] w-10 rounded-full bg-neutral-200" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          {items.map((i, n) => {
            const on = under(path, i.href);
            const wide = items.length % 2 === 1 && n === items.length - 1;
            return (
              <Link
                key={i.href}
                href={i.href}
                onClick={() => setOpen(false)}
                className={`flex min-h-[54px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[14px] font-bold leading-tight ${wide ? "col-span-2" : ""} ${
                  on ? "border-[#8B1E0F] bg-[#8B1E0F]/5 text-[#8B1E0F]" : "border-neutral-200 text-neutral-800 active:bg-neutral-50"
                }`}
              >
                <span className="shrink-0 text-[#8B1E0F]"><Icon name={i.icon} size={21} /></span>
                {t(i.label)}
              </Link>
            );
          })}
        </div>
        {isLoggedIn && (
          <form action="/api/logout" method="post" className="mt-4">
            <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 py-3 text-[13.5px] font-bold text-neutral-600 active:bg-neutral-50">
              <Icon name="logout" size={20} />
              {t("გასვლა")}
            </button>
          </form>
        )}
      </div>

      {/* tab bar */}
      <nav aria-label={t("მენიუ")} className="fixed inset-x-0 bottom-0 z-[57] border-t border-black/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-lg items-end">
          {tab("/", "მთავარი", "home")}
          {tab("/calendar", "კალენდარი", "calendar")}
          <div className="flex flex-1 flex-col items-center">
            <Link
              href={cabinetHref}
              onClick={() => setOpen(false)}
              aria-label={t(isLoggedIn ? "კაბინეტი" : "შესვლა")}
              aria-current={cabinetOn ? "page" : undefined}
              className={`-mt-5 flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[#8B1E0F] text-white ring-[5px] ring-white shadow-[0_2px_8px_rgba(0,0,0,0.12)] transition-transform active:scale-95 ${cabinetOn ? "bg-[#6f1709]" : ""}`}
            >
              <Icon name="user" size={24} bold />
            </Link>
            <span className="pb-1 pt-0.5 text-[10.5px] font-bold text-[#8B1E0F]">{t(isLoggedIn ? "კაბინეტი" : "შესვლა")}</span>
          </div>
          {tab("/rankings", "რეიტინგი", "rating")}
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className={`flex flex-1 flex-col items-center gap-1 pb-1 pt-2 text-[10.5px] font-bold ${moreOn ? "text-[#8B1E0F]" : "text-neutral-500"}`}
          >
            <Icon name={open ? "close" : "more"} bold={moreOn} />
            {t(open ? "დახურვა" : "მეტი")}
          </button>
        </div>
      </nav>
    </div>
  );
}
