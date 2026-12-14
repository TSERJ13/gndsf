"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  Users, 
  HeartHandshake, 
  Building2, 
  Trophy, 
  Newspaper, 
  CalendarDays, 
  FileText, 
  Mail, 
  Settings,
  Menu,
  ChevronLeft,
  LogOut,
  Briefcase,
  CreditCard,
  ArrowRightLeft,
  User,
  Bell,
  UserCog,
  GraduationCap
} from "lucide-react";
import { useT } from "@/lib/i18n/client";

export type NavItem = {
  href: string;
  label: string;
  show: boolean;
  group?: string;
};

export const ICONS: Record<string, React.ElementType> = {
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
  "/portal/users": UserCog,
  "/portal/push": Bell,
  "/portal/mail": Mail,
  "/portal/e-cards": CreditCard,
  "/portal/settings": Settings,
  "/portal/edit-requests": FileText,
  "/portal/club-registrations": Building2,
};

export default function AdminSidebar({ 
  nav,
  userRole
}: { 
  nav: NavItem[];
  userRole?: string;
}) {
  const t = useT();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const pathname = usePathname();
  const collapsedView = isCollapsed && !isMobileOpen;

  return (
    <>
      <aside 
        className={`fixed left-0 z-40 flex flex-col border-r border-neutral-200 bg-white transition-all duration-300 md:sticky md:top-[100px] lg:top-[190px] md:h-[calc(100vh-100px)] lg:h-[calc(100vh-190px)] ${
          isMobileOpen ? "translate-x-0 w-64 top-[100px] h-[calc(100vh-100px)]" : "-translate-x-full md:translate-x-0"
        } ${isCollapsed && !isMobileOpen ? "md:w-20" : "md:w-64"}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-neutral-100 px-4">
          <Link href="/" className={`flex items-center gap-2.5 overflow-hidden ${isCollapsed && !isMobileOpen ? 'opacity-0 w-0 hidden' : 'opacity-100 w-auto'}`}>
            <Image src="/brand/logo.png" alt="" width={30} height={30} className="shrink-0" />
            <div className="whitespace-nowrap">
              <div className="text-sm font-semibold leading-none">GNDSF</div>
              <div className="mt-0.5 text-[11px] font-medium text-wine uppercase tracking-wider">{userRole || t("ადმინისტრირება")}</div>
            </div>
          </Link>
          
          {/* Close button for mobile */}
          <button 
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <ChevronLeft size={20} />
          </button>
        </div>

        {/* Desktop floating toggle button */}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden md:flex absolute -right-3.5 top-1/2 -translate-y-1/2 h-7 w-7 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 shadow-sm hover:bg-neutral-50 hover:text-neutral-900 transition-transform"
        >
          {isCollapsed ? <Menu size={14} /> : <ChevronLeft size={16} />}
        </button>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-6 pt-3">
          {nav.map((n, idx) => {
            const h = n.href.split("?")[0];
            const showGroup = n.group && n.group !== nav[idx - 1]?.group;
            const Icon = ICONS[h] || Settings;
            const isActive = h === "/portal" ? pathname === "/portal" : pathname === h || pathname.startsWith(h + "/");
            
            return (
              <div key={n.href}>
              {showGroup && (
                collapsedView ? (
                  <div className="mx-3 my-2 border-t border-neutral-200" />
                ) : (
                  <div className="px-3 pb-1 pt-4 text-[11px] font-bold uppercase tracking-wide text-neutral-400">{n.group}</div>
                )
              )}
              <Link
                href={n.href}
                onClick={() => setIsMobileOpen(false)}
                title={isCollapsed && !isMobileOpen ? n.label : undefined}
                className={`flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                  isActive 
                    ? "bg-[#8B1E0F] text-white shadow-sm" 
                    : "text-neutral-700 hover:bg-[#8B1E0F]/10 hover:text-[#8B1E0F]"
                }`}
              >
                <Icon size={20} className="shrink-0" />
                {(() => {
                  // "ათლეტები (1 განხილვაში)" -> text + a small count pill
                  const m = n.label.match(/^(.*?)\s*\((\d+)[^)]*\)\s*$/);
                  const text = m ? m[1] : n.label;
                  return (
                    <span className={`flex min-w-0 flex-1 items-center justify-between gap-2 whitespace-nowrap transition-all duration-300 ${isCollapsed && !isMobileOpen ? 'w-0 opacity-0 overflow-hidden' : 'w-auto opacity-100'}`}>
                      <span className="truncate">{text}</span>
                      {m && (
                        <span className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${isActive ? "bg-white text-[#8B1E0F]" : "bg-[#8B1E0F] text-white"}`}>
                          {m[2]}
                        </span>
                      )}
                    </span>
                  );
                })()}
              </Link>
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
