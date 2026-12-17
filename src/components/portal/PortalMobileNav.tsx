"use client";

// Phone navigation inside the cabinet. The bar is the same as the public
// site's (მთავარი · კალენდარი · ● · რეიტინგი · მეტი); only the middle button
// changes: here it opens the cabinet menu for the signed-in role, with a
// badge for pending items. "მეტი" holds the public-site links only.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, FileText, GraduationCap, LayoutGrid, LogOut, Newspaper, Plus, Settings, Trophy, Users, X } from "lucide-react";
import { ICONS, type NavItem } from "./AdminSidebar";
import { useT } from "@/lib/i18n/client";
import { Icon as TabIcon } from "@/components/AppTabBar";

const baseHref = (href: string) => href.split("?")[0];

// Public-site links for "მეტი" (same list as the site's own bar).
const SITE = [
  { href: "/competitions", label: "შედეგები", Icon: Trophy },
  { href: "/athletes", label: "ათლეტები", Icon: Users },
  { href: "/news", label: "სიახლეები", Icon: Newspaper },
  { href: "/clubs", label: "კლუბები", Icon: Building2 },
  { href: "/seminars", label: "სემინარები", Icon: GraduationCap },
  { href: "/documents", label: "დოკუმენტები", Icon: FileText },
];

export default function PortalMobileNav({ nav, userRole, addHref }: { nav: NavItem[]; userRole?: string; addHref?: string }) {
  const t = useT();
  const [sheet, setSheet] = useState<null | "cabinet" | "site">(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const pathname = usePathname();
  useEffect(() => setSheet(null), [pathname]);

  const isActive = (href: string) => {
    const h = baseHref(href);
    return h === "/portal" ? pathname === "/portal" : pathname === h || pathname.startsWith(h + "/");
  };
  const count = (n: NavItem) => n.badge ?? 0;
  const clean = (label: string) => label;
  const pending = nav.reduce((s, i) => s + count(i), 0);

  // Requests first (as "მოსაგვარებელი"), then the rest in their own order.
  const isReq = (n: NavItem) => !addHref && n.groupKey === "review";
  const requests = nav.filter(isReq);
  const rest = nav.filter((n) => !isReq(n));

  if (!mounted) return null;

  const tile = (n: NavItem) => {
    const Icon = ICONS[baseHref(n.href)] || Settings;
    const active = isActive(n.href);
    const c = count(n);
    return (
      <Link
        key={n.href}
        href={n.href}
        className={`relative flex min-h-[52px] items-center gap-2.5 rounded-xl border px-3 py-3 text-[14px] font-semibold leading-tight ${
          active ? "border-[#8B1E0F] bg-[#8B1E0F] text-white" : "border-neutral-200 bg-white text-neutral-800 active:bg-neutral-50"
        }`}
      >
        <Icon size={20} className={`shrink-0 ${active ? "" : "text-[#8B1E0F]"}`} />
        <span className="min-w-0 flex-1 truncate">{clean(n.label)}</span>
        {c > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#e3a21a] px-1.5 text-[11px] font-bold text-white">{c}</span>}
      </Link>
    );
  };

  const bar = (href: string, label: string, icon: string) => (
    <Link href={href} className="flex flex-1 flex-col items-center gap-1 pb-1 pt-2 text-[10.5px] font-bold text-neutral-500">
      <TabIcon name={icon} />
      <span>{t(label)}</span>
    </Link>
  );

  return createPortal(
    <div className="md:hidden">
      {sheet && <div className="fixed inset-0 z-[90] bg-black/40" onClick={() => setSheet(null)} />}

      {sheet === "cabinet" && (
        <nav className="fixed inset-x-0 bottom-0 z-[100] max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white px-4 pt-3 pb-[calc(96px+env(safe-area-inset-bottom))] shadow-2xl">
          <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-neutral-200" />
          <div className="mb-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B1E0F]">{userRole ?? t("კაბინეტი")}</div>
            <div className="text-[17px] font-bold text-neutral-900">{t("კაბინეტი")}</div>
          </div>
          {addHref && (
            <Link href={addHref} className="mb-3 flex items-center justify-center gap-2 rounded-xl bg-[#8B1E0F] px-4 py-3.5 text-[15px] font-bold text-white active:scale-[0.99]">
              <Plus size={20} />{t("ათლეტის დამატება")}
            </Link>
          )}
          {requests.length > 0 && (
            <>
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-neutral-400">{t("მოსაგვარებელი")}</div>
              <div className="mb-4 grid grid-cols-2 gap-2">{requests.map(tile)}</div>
            </>
          )}
          {rest.length <= 12 ? (
            <div className="grid grid-cols-2 gap-2">{rest.map(tile)}</div>
          ) : [...new Set(rest.map((n) => n.groupKey ?? ""))].map((g) => {
            const items = rest.filter((n) => (n.groupKey ?? "") === g);
            return (
              <div key={g || "top"} className="mb-4">
                {g && <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-neutral-400">{items[0].group}</div>}
                <div className="grid grid-cols-2 gap-2">{items.map(tile)}</div>
              </div>
            );
          })}
          <form action="/api/logout" method="post" className="mt-4">
            <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 px-4 py-3 text-[14px] font-semibold text-neutral-600 active:bg-neutral-50">
              <LogOut size={18} />{t("გასვლა")}
            </button>
          </form>
        </nav>
      )}

      {sheet === "site" && (
        <nav className="fixed inset-x-0 bottom-0 z-[100] max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white px-4 pt-3 pb-[calc(96px+env(safe-area-inset-bottom))] shadow-2xl">
          <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-neutral-200" />
          <div className="grid grid-cols-2 gap-2">
            {SITE.map(({ href, label, Icon }) => (
              <Link key={href} href={href} className="flex min-h-[52px] items-center gap-2.5 rounded-xl border border-neutral-200 px-3 py-3 text-[14px] font-semibold text-neutral-800 active:bg-neutral-50">
                <Icon size={20} className="shrink-0 text-[#8B1E0F]" />
                {t(label)}
              </Link>
            ))}
          </div>
        </nav>
      )}

      <div className="fixed inset-x-0 bottom-0 z-[110] border-t border-black/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-lg items-end">
          {bar("/", t("მთავარი"), "home")}
          {bar("/calendar", t("კალენდარი"), "calendar")}
          <div className="flex flex-1 flex-col items-center">
            <button
              type="button"
              onClick={() => setSheet(sheet === "cabinet" ? null : "cabinet")}
              aria-expanded={sheet === "cabinet"}
              aria-label={t("კაბინეტის მენიუ")}
              className={`relative -mt-5 flex h-[54px] w-[54px] items-center justify-center rounded-full text-white ring-[5px] ring-white shadow-[0_2px_8px_rgba(0,0,0,0.12)] transition-transform active:scale-95 ${sheet === "cabinet" ? "bg-neutral-900" : "bg-[#8B1E0F]"}`}
            >
              {sheet === "cabinet" ? <X size={24} strokeWidth={2.4} /> : <LayoutGrid size={22} strokeWidth={2.4} />}
              {sheet !== "cabinet" && pending > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#e3a21a] px-1 text-[10px] font-bold text-white">{pending}</span>
              )}
            </button>
            <span className={`pb-1 pt-0.5 text-[10.5px] font-bold ${sheet === "cabinet" ? "text-neutral-900" : "text-[#8B1E0F]"}`}>{t(sheet === "cabinet" ? "დახურვა" : "მენიუ")}</span>
          </div>
          {bar("/rankings", t("რეიტინგი"), "rating")}
          <button
            type="button"
            onClick={() => setSheet(sheet === "site" ? null : "site")}
            aria-expanded={sheet === "site"}
            className={`flex flex-1 flex-col items-center gap-1 pb-1 pt-2 text-[10.5px] font-bold ${sheet === "site" ? "text-[#8B1E0F]" : "text-neutral-500"}`}
          >
            <TabIcon name={sheet === "site" ? "close" : "more"} bold={sheet === "site"} />
            <span>{t(sheet === "site" ? "დახურვა" : "მეტი")}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
