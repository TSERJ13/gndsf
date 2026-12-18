"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { UserPen, Store, LayoutDashboard, Users, HeartHandshake, Building2, Trophy, Newspaper, CalendarDays, FileText, Settings, Menu, LogOut, PanelLeftClose, PanelLeftOpen, Briefcase, CreditCard, ArrowRightLeft, User, Bell, UserCog, GraduationCap, Wallet, LayoutTemplate, MessageSquareText, Archive } from "lucide-react";
import { useT } from "@/lib/i18n/client";

export type NavItem = {
  href: string;
  label: string;
  show: boolean;
  group?: string;
  groupKey?: string;
  badge?: number;
};

export const ICONS: Record<string, React.ElementType> = {
  "/portal/payments": Wallet,
  "/portal": LayoutDashboard,
  "/portal/workspace": Briefcase,
  "/portal/athletes": Users,
  "/portal/partnerships": HeartHandshake,
  "/portal/solo": User,
  "/portal/transfers": ArrowRightLeft,
  "/portal/clubs": Building2,
  "/portal/competitions": Trophy,
  "/portal/tournaments": Trophy,
  "/portal/news": Newspaper,
  "/portal/calendar": CalendarDays,
  "/portal/seminars": GraduationCap,
  "/portal/documents": FileText,
  "/portal/pages": LayoutTemplate,
  "/portal/users": UserCog,
  "/portal/push": Bell,
  "/portal/sms": MessageSquareText,
  "/portal/archive": Archive,
  "/portal/e-cards": CreditCard,
  "/portal/settings": Settings,
  "/portal/edit-requests": UserPen,
  "/portal/club-registrations": Store,
};

export default function AdminSidebar({
  nav,
  userRole,
  userName = "",
  userEmail = "",
}: {
  nav: NavItem[];
  userRole?: string;
  userName?: string;
  userEmail?: string;
}) {
  const t = useT();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [tip, setTip] = useState<{ label: string; top: number } | null>(null);
  // remember the choice between visits
  useEffect(() => {
    try { if (localStorage.getItem("gndsf_sidebar") === "1") setIsCollapsed(true); } catch {}
  }, []);
  const toggle = () => {
    setTip(null);
    setIsCollapsed((v) => {
      try { localStorage.setItem("gndsf_sidebar", v ? "0" : "1"); } catch {}
      return !v;
    });
  };
  const pathname = usePathname();
  const c = isCollapsed;
  const initials = (userName || userEmail).split(/[\s@.]/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const reviewTotal = nav.filter((n) => n.groupKey === "review").reduce((s, n) => s + (n.badge ?? 0), 0);

  return (
    <aside
      className={`admin-sidebar relative flex flex-col border-r border-neutral-200 bg-white transition-[width] duration-300 md:sticky md:top-[env(safe-area-inset-top)] md:h-[calc(100vh-env(safe-area-inset-top))] ${c ? "w-[72px]" : "w-64"}`}
    >
      <div className={`flex h-14 shrink-0 items-center border-b border-neutral-100 ${c ? "justify-center px-2" : "gap-2.5 pl-4 pr-2"}`}>
        {!c && (
          <>
            <Image src="/brand/logo.png" alt="" width={30} height={30} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-bold leading-none text-neutral-900">GNDSF</div>
              <div className="mt-1 truncate text-[11px] font-semibold text-[#8B1E0F]">{userRole || t("ადმინისტრირება")}</div>
            </div>
          </>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={c ? t("გაშლა") : t("დაკეცვა")}
          title={c ? t("გაშლა") : t("დაკეცვა")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-neutral-400 outline-none transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:ring-2 focus-visible:ring-[#8B1E0F]/30"
        >
          {c ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
        </button>
      </div>

      <nav onScroll={() => setTip(null)} className={`flex-1 overflow-y-auto pb-4 pt-2 [scrollbar-width:thin] ${c ? "px-2 [scrollbar-width:none]" : "px-3"}`}>
        {nav.map((n, idx) => {
          const h = n.href.split("?")[0];
          const showGroup = n.groupKey && n.groupKey !== nav[idx - 1]?.groupKey;
          const Icon = ICONS[h] || Settings;
          const active = h === "/portal" ? pathname === "/portal" : pathname === h || pathname.startsWith(h + "/");
          const badge = n.badge ?? 0;
          return (
            <div key={n.href}>
              {showGroup &&
                (c ? (
                  <div className="mx-2 my-2.5 border-t border-neutral-100" />
                ) : (
                  <div className="flex items-center justify-between px-3 pb-1.5 pt-4">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-neutral-400">{n.group}</span>
                    {n.groupKey === "review" && reviewTotal > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[#e3a21a]" />}
                  </div>
                ))}
              <Link
                href={n.href}
                aria-label={c ? n.label : undefined}
                onMouseEnter={c ? (e) => { const r = e.currentTarget.getBoundingClientRect(); setTip({ label: badge > 0 ? `${n.label} · ${badge}` : n.label, top: r.top + r.height / 2 }); } : undefined}
                onMouseLeave={c ? () => setTip(null) : undefined}
                className={`group relative mb-0.5 flex h-10 items-center rounded-xl text-[13.5px] font-medium transition-colors ${c ? "justify-center" : "gap-3 px-3"} ${
                  active ? "bg-[#8B1E0F] text-white shadow-sm" : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900"
                }`}
              >
                <Icon size={19} className={`shrink-0 ${active ? "" : "text-neutral-500 group-hover:text-[#8B1E0F]"}`} />
                {!c && <span className="min-w-0 flex-1 truncate">{n.label}</span>}

                {badge > 0 &&
                  (c ? (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#e3a21a] ring-2 ring-white" />
                  ) : (
                    <span className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${active ? "bg-white text-[#8B1E0F]" : "bg-[#e3a21a] text-white"}`}>
                      {badge}
                    </span>
                  ))}
              </Link>
            </div>
          );
        })}
      </nav>

      <div className={`border-t border-neutral-100 p-3 ${c ? "flex flex-col items-center gap-2" : "flex items-center gap-2.5"}`}>
        <span title={c ? `${userName} · ${userEmail}` : undefined} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8B1E0F]/10 text-[12px] font-bold text-[#8B1E0F]">
          {initials || "·"}
        </span>
        {!c && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-neutral-900">{userName}</span>
            <span className="block truncate text-[11px] text-neutral-500">{userEmail}</span>
          </span>
        )}
        <form action="/api/logout" method="post">
          <button aria-label={t("გასვლა")} title={t("გასვლა")} className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-400 hover:bg-red-50 hover:text-red-600">
            <LogOut size={17} />
          </button>
        </form>
      </div>
      {c && tip && (
        <span
          style={{ top: tip.top }}
          className="pointer-events-none fixed left-[80px] z-[60] -translate-y-1/2 whitespace-nowrap rounded-lg bg-neutral-900 px-2.5 py-1.5 text-[12px] font-semibold text-white shadow-lg"
        >
          {tip.label}
        </span>
      )}
    </aside>
  );
}
