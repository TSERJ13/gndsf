"use client";

// Phone navigation for the portal, laid out like the public app bar so the two
// feel the same: მთავარი (site home) · two main sections · ● cabinet (dashboard)
// · მეტი (everything else, quick actions, site links, sign out).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Home, LayoutGrid, LogOut, Newspaper, Plus, Settings, Trophy, User, BarChart3, X } from "lucide-react";
import { ICONS, type NavItem } from "./AdminSidebar";
import { useT } from "@/lib/i18n/client";

const baseHref = (href: string) => href.split("?")[0];
// Preferred sections for the two bar slots, first two that the user has win.
const SLOT_ORDER_CLUB = ["/portal/athletes", "/portal/tournaments", "/portal/partnerships"];
const SLOT_ORDER_STAFF = ["/portal/athletes", "/portal/competitions", "/portal/seminars", "/portal/partnerships", "/portal/clubs"];
const SHORT: Record<string, string> = { "/portal/tournaments": "ტურნირები", "/portal/competitions": "შეჯიბრებები" };

const SITE = [
  { href: "/", label: "მთავარი", Icon: Home },
  { href: "/calendar", label: "კალენდარი", Icon: CalendarDays },
  { href: "/rankings", label: "რეიტინგი", Icon: BarChart3 },
  { href: "/competitions", label: "შედეგები", Icon: Trophy },
  { href: "/news", label: "სიახლეები", Icon: Newspaper },
];

export default function PortalMobileNav({ nav, userRole, addHref }: { nav: NavItem[]; userRole?: string; addHref?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => {
    const h = baseHref(href);
    return h === "/portal" ? pathname === "/portal" : pathname === h || pathname.startsWith(h + "/");
  };
  const count = (label: string) => label.match(/\((\d+)/)?.[1];
  const clean = (label: string) => label.replace(/\s*\(.*\)$/, "");

  const order = addHref ? SLOT_ORDER_CLUB : SLOT_ORDER_STAFF;
  const slots = order.map((h) => nav.find((n) => baseHref(n.href) === h)).filter(Boolean).slice(0, 2) as NavItem[];
  const cabinetOn = pathname === "/portal";
  const moreOn = open || (!cabinetOn && !slots.some((n) => isActive(n.href)));

  if (!mounted) return null;

  const renderTab = (n: NavItem) => {
    const Icon = ICONS[baseHref(n.href)] || LayoutGrid;
    const active = isActive(n.href);
    const c = count(n.label);
    return (
      <Link
        key={n.href}
        href={n.href}
        className={`relative flex flex-1 flex-col items-center gap-1 pb-1 pt-2 text-[10.5px] font-bold ${active ? "text-[#8B1E0F]" : "text-neutral-500"}`}
      >
        <span className="relative">
          <Icon size={22} strokeWidth={active ? 2.4 : 1.8} />
          {c && (
            <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B83A14] px-1 text-[10px] font-bold text-white">{c}</span>
          )}
        </span>
        <span>{t(SHORT[baseHref(n.href)] ?? clean(n.label))}</span>
      </Link>
    );
  };

  return createPortal(
    <div className="md:hidden">
      {open && (
        <>
          <div className="fixed inset-0 z-[90] bg-black/40" onClick={() => setOpen(false)} />
          <nav className="fixed inset-x-0 bottom-0 z-[100] max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white px-4 pt-4 pb-[calc(90px+env(safe-area-inset-bottom))] shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium text-[#8B1E0F]">{userRole ?? t("პანელი")}</div>
                <div className="text-[16px] font-bold text-neutral-900">{t("მენიუ")}</div>
              </div>
              <button onClick={() => setOpen(false)} aria-label="close" className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
                <X size={20} />
              </button>
            </div>

            {addHref && (
              <Link href={addHref} className="mb-3 flex items-center justify-center gap-2 rounded-xl bg-[#8B1E0F] px-4 py-3.5 text-[15px] font-bold text-white active:scale-[0.99]">
                <Plus size={20} />{t("ათლეტის დამატება")}
              </Link>
            )}

            <div className="grid grid-cols-2 gap-2">
              {nav.map((n) => {
                const Icon = ICONS[baseHref(n.href)] || Settings;
                const active = isActive(n.href);
                const c = count(n.label);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={`relative flex items-center gap-2.5 rounded-xl border px-3 py-3.5 text-[14px] font-medium leading-tight ${
                      active ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-200 bg-white text-neutral-800 active:bg-neutral-50"
                    }`}
                  >
                    <Icon size={20} className={`shrink-0 ${active ? "" : "text-[#8B1E0F]"}`} />
                    <span>{clean(n.label)}</span>
                    {c && (
                      <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B83A14] px-1 text-[11px] font-bold text-white">{c}</span>
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="mt-5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">{t("საიტი")}</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {SITE.map(({ href, label, Icon }) => (
                <Link key={href} href={href} className="flex flex-col items-center gap-1.5 rounded-xl border border-neutral-200 px-2 py-3 text-[12px] font-medium text-neutral-700 active:bg-neutral-50">
                  <Icon size={20} className="text-[#8B1E0F]" />
                  {t(label)}
                </Link>
              ))}
            </div>

            <form action="/api/logout" method="post" className="mt-5">
              <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 px-4 py-3 text-[14px] font-semibold text-neutral-600 active:bg-neutral-50">
                <LogOut size={18} />{t("გასვლა")}
              </button>
            </form>
          </nav>
        </>
      )}

      <div className="fixed inset-x-0 bottom-0 z-[110] border-t border-black/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-lg items-end">
          <Link href="/" className="flex flex-1 flex-col items-center gap-1 pb-1 pt-2 text-[10.5px] font-bold text-neutral-500">
            <Home size={22} strokeWidth={1.8} />
            <span>{t("მთავარი")}</span>
          </Link>
          {slots[0] && renderTab(slots[0])}
          <div className="flex flex-1 justify-center">
            <Link
              href="/portal"
              aria-label={t("კაბინეტი")}
              aria-current={cabinetOn ? "page" : undefined}
              className={`-mt-5 mb-1.5 flex h-[54px] w-[54px] items-center justify-center rounded-full text-white ring-[5px] ring-white shadow-[0_2px_8px_rgba(0,0,0,0.12)] transition-transform active:scale-95 ${cabinetOn ? "bg-[#6f1709]" : "bg-[#8B1E0F]"}`}
            >
              <User size={24} strokeWidth={2.4} />
            </Link>
          </div>
          {slots[1] && renderTab(slots[1])}
          <button
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className={`flex flex-1 flex-col items-center gap-1 pb-1 pt-2 text-[10.5px] font-bold ${moreOn ? "text-[#8B1E0F]" : "text-neutral-500"}`}
          >
            {open ? <X size={22} strokeWidth={2.4} /> : <LayoutGrid size={22} strokeWidth={moreOn ? 2.4 : 1.8} />}
            <span>{t(open ? "დახურვა" : "მეტი")}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
