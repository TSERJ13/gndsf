"use client";

// Phone navigation for the portal: an app-style bar pinned to the bottom with
// the main sections, and a "More" button that opens a sheet with everything.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LayoutGrid, Plus, Settings, X } from "lucide-react";
import { ICONS, type NavItem } from "./AdminSidebar";
import { useT } from "@/lib/i18n/client";

const baseHref = (href: string) => href.split("?")[0];
const TAB_ORDER = ["/portal", "/portal/athletes", "/portal/partnerships", "/portal/transfers", "/portal/competitions", "/portal/clubs"];
const SHORT: Record<string, string> = { "/portal": "დაფა" };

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

  const tabs = TAB_ORDER.map((h) => nav.find((n) => baseHref(n.href) === h)).filter(Boolean).slice(0, addHref ? 3 : 4) as NavItem[];
  const moreActive = !tabs.some((n) => isActive(n.href));

  if (!mounted) return null;

  const left = addHref ? tabs.slice(0, 2) : tabs;
  const right = addHref ? tabs.slice(2) : [];
  const renderTab = (n: NavItem) => {
    const Icon = ICONS[baseHref(n.href)] || LayoutDashboard;
    const active = isActive(n.href);
    const c = count(n.label);
    return (
      <Link
        key={n.href}
        href={n.href}
        className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${active ? "text-[#8B1E0F]" : "text-neutral-500"}`}
      >
        <span className="relative">
          <Icon size={23} strokeWidth={active ? 2.4 : 1.8} />
          {c && (
            <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B83A14] px-1 text-[10px] font-bold text-white">{c}</span>
          )}
        </span>
        <span>{SHORT[baseHref(n.href)] ?? clean(n.label)}</span>
      </Link>
    );
  };

  return createPortal(
    <div className="md:hidden">
      {open && (
        <>
          <div className="fixed inset-0 z-[90] bg-black/40" onClick={() => setOpen(false)} />
          <nav className="fixed inset-x-0 bottom-0 z-[100] max-h-[80vh] overflow-y-auto rounded-t-3xl bg-white p-4 pb-8 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium text-[#8B1E0F]">{userRole ?? t("პანელი")}</div>
                <div className="text-[16px] font-bold text-neutral-900">{t("მენიუ")}</div>
              </div>
              <button onClick={() => setOpen(false)} aria-label="close" className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
                <X size={20} />
              </button>
            </div>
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
          </nav>
        </>
      )}

      <div className="fixed inset-x-0 bottom-0 z-[80] border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-lg items-stretch px-1">
          {left.map(renderTab)}
          {addHref && (
            <Link href={addHref} aria-label="ათლეტის დამატება" className="flex flex-1 items-start justify-center">
              <span className="-mt-5 flex h-[52px] w-[52px] items-center justify-center rounded-full border-4 border-[#f6f5f3] bg-[#8B1E0F] text-white shadow-md active:scale-95">
                <Plus size={26} />
              </span>
            </Link>
          )}
          {right.map(renderTab)}
          <button
            onClick={() => setOpen(true)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${moreActive ? "text-[#8B1E0F]" : "text-neutral-500"}`}
          >
            <LayoutGrid size={23} strokeWidth={moreActive ? 2.4 : 1.8} />
            <span>{t("მეტი")}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
