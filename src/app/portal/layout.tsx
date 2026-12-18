import { ExternalLink, Globe, GraduationCap, LogOut, Trophy } from "lucide-react";
import Link from "next/link";
import { requireBackoffice, can } from "@/lib/rbac";
import { db } from "@/lib/db";
import AdminSidebar from "@/components/portal/AdminSidebar";
import PortalMobileNav from "@/components/portal/PortalMobileNav";
import { getT } from "@/lib/i18n/server";
import LangSwitch from "@/components/LangSwitch";

const ROLE_LABELS: Record<string, string> = {
  ATHLETE: "ათლეტი",
  SUPER_ADMIN: "სუპერადმინი",
  PRESIDENT: "პრეზიდენტი",
  VICE_PRESIDENT: "ვიცე-პრეზიდენტი",
  GENERAL_SECRETARY: "გენერალური მდივანი",
  REGIONAL_REP: "რეგიონული წარმომადგენელი",
  CLUB_MANAGER: "კლუბის მენეჯერი",
  SEMINAR_ORGANIZER: "ორგანიზატორი",
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  const user = await requireBackoffice();
  const organizerOnly = user.role === "SEMINAR_ORGANIZER";
  const isRegistryAdmin = user.role !== "CLUB_MANAGER" && can(user, "ATHLETE_MANAGE_ALL");
  const canReviewSignups = can(user, "CLUB_SIGNUP_REVIEW");
  let pendingSignups = 0;
  if (canReviewSignups) {
    try {
      pendingSignups = await db.clubRegistration.count({ where: { status: "PENDING" } });
    } catch (err) {
      console.error("Failed to count pending club registrations:", err);
    }
  }

  let pendingEcards = 0;
  if (can(user, "ECARD_REVIEW")) {
    try {
      pendingEcards = await db.athleteRegistration.count({ where: { status: "PENDING" } });
    } catch (err) {
      console.error("Failed to count pending e-cards:", err);
    }
  }

  let pendingAthletes = 0;
  if (can(user, "ATHLETE_APPROVE") || user.role === "CLUB_MANAGER") {
    try {
      pendingAthletes = await db.athlete.count({
        where: {
          status: "PENDING",
          ...(user.role === "CLUB_MANAGER" && user.clubId
            ? { clubMemberships: { some: { clubId: user.clubId, endDate: null } } }
            : {}),
        },
      });
    } catch (err) {
      console.error("Failed to count pending athletes:", err);
    }
  }

  const isClub = user.role === "CLUB_MANAGER";
  const reviewerOf = (cap: Parameters<typeof can>[1]) => can(user, cap);
  const safeCount = async (fn: () => Promise<number>) => {
    try {
      return await fn();
    } catch {
      return 0;
    }
  };
  const [pendingEdits, pendingTransfers] = await Promise.all([
    reviewerOf("ATHLETE_EDIT_REVIEW") ? safeCount(() => db.athleteEditRequest.count({ where: { status: "PENDING" } })) : 0,
    (!isClub && can(user, "TRANSFER_REVIEW")) || isClub
      ? safeCount(() =>
          db.clubTransferRequest.count({
            where: { status: "PENDING", ...(isClub && user.clubId ? { fromClubId: user.clubId } : {}) },
          }),
        )
      : 0,
  ]);

  // Grouped by what the user does: review → registry → events → site → system.
  const G = {
    review: { key: "review", label: t("განსახილველი") },
    registry: { key: "registry", label: t("რეესტრი") },
    events: { key: "events", label: isClub ? t("შეჯიბრებები") : t("ღონისძიებები") },
    site: { key: "site", label: t("საიტი") },
    system: { key: "system", label: t("სისტემა") },
  };
  const nav = [
    { href: "/portal", label: t("დაფა"), show: !organizerOnly },
    { href: "/portal/workspace", label: t("სამუშაო სივრცე"), show: !organizerOnly },
    { g: G.review, href: "/portal/e-cards", label: "E-Cards", badge: pendingEcards, show: can(user, "ECARD_REVIEW") },
    { g: G.review, href: "/portal/club-registrations", label: t("კლუბის მოთხოვნები"), badge: pendingSignups, show: canReviewSignups },
    { g: G.review, href: "/portal/edit-requests", label: t("მონაცემების ცვლილება"), badge: pendingEdits, show: reviewerOf("ATHLETE_EDIT_REVIEW") },
    { g: G.review, href: "/portal/transfers", label: t("ტრანსფერები"), badge: pendingTransfers, show: (!isClub && can(user, "TRANSFER_REVIEW")) || isClub },
    {
      g: G.registry,
      href: pendingAthletes > 0 && !isClub ? "/portal/athletes?status=PENDING" : "/portal/athletes",
      label: t("ათლეტები"),
      badge: pendingAthletes,
      show: isRegistryAdmin || isClub,
    },
    { g: G.registry, href: "/portal/partnerships", label: t("წყვილები"), show: isRegistryAdmin || isClub },
    { g: G.registry, href: "/portal/solo", label: t("სოლო"), show: isRegistryAdmin || isClub },
    { g: G.registry, href: "/portal/clubs", label: t("კლუბები"), show: !isClub && can(user, "CLUB_MANAGE") },
    { g: G.registry, href: "/portal/archive", label: t("არქივი"), show: !isClub && can(user, "ATHLETE_MANAGE_ALL") },
    { g: G.events, href: "/portal/competitions", label: t("შეჯიბრებები"), show: !isClub && can(user, "COMPETITION_VIEW") },
    { g: G.events, href: "/portal/tournaments", label: t("ტურნირები"), show: isClub },
    { g: G.events, href: "/portal/seminars", label: t("სემინარები"), show: can(user, "SEMINAR_MANAGE") || can(user, "SEMINAR_ORGANIZE") },
    { g: G.events, href: "/portal/calendar", label: t("კალენდარი"), show: !isClub && can(user, "CALENDAR_MANAGE") },
    { g: G.site, href: "/portal/news", label: t("სიახლეები"), show: !isClub && can(user, "NEWS_MANAGE") },
    { g: G.site, href: "/portal/documents", label: t("დოკუმენტები"), show: !isClub && can(user, "DOCUMENT_MANAGE") },
    { g: G.site, href: "/portal/pages", label: t("გვერდები"), show: can(user, "PAGES_MANAGE") },
    { g: G.site, href: "/portal/push", label: t("აპის შეტყობინებები"), show: !isClub && can(user, "PUSH_SEND") },
    { g: G.site, href: "/portal/sms", label: t("SMS მენეჯერი"), show: !isClub && can(user, "SMS_SEND") },
    { g: G.system, href: "/portal/users", label: t("მომხმარებლები"), show: can(user, "USER_MANAGE") },
    { g: G.system, href: "/portal/settings", label: t("პარამეტრები"), show: !organizerOnly },
  ]
    .filter((n) => n.show)
    .map((n) => {
      const it = n as { href: string; label: string; show: boolean; badge?: number; g?: { key: string; label: string } };
      return { href: it.href, label: it.label, show: true, badge: it.badge ?? 0, groupKey: it.g?.key, group: it.g?.label };
    });


  if (organizerOnly) {
    const tab = "flex flex-1 flex-col items-center gap-1 pb-1.5 pt-2 text-[10.5px] font-bold text-neutral-500 active:text-[#8B1E0F]";
    // A seminar (congress) organizer and a tournament organizer get separate menus.
    const [semN, compN] = await Promise.all([
      safeCount(() => db.seminar.count({ where: { organizerId: user.id } })),
      safeCount(() => db.competition.count({ where: { organizerId: user.id } })),
    ]);
    const showSem = semN > 0 || compN === 0;
    const showComp = compN > 0;
    const home = showSem ? "/portal/seminars" : "/portal/tournaments";
    return (
      <div className="min-h-screen bg-[#f6f5f3] text-neutral-900">
        <header className="sticky top-[env(safe-area-inset-top)] z-40 hidden border-b border-neutral-200 bg-white/95 backdrop-blur md:block">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 md:h-14 md:px-8">
            <a href={home} className="flex min-w-0 items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-header@2x.png" alt="GNDSF" className="h-10 w-auto shrink-0 md:h-8" />
              <div className="min-w-0 leading-tight">
                <div className="text-[14px] font-bold">GNDSF</div>
                <div className="truncate text-[11px] font-semibold text-[#8B1E0F]">{t("ორგანიზატორი")}</div>
              </div>
            </a>
            <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
              {showSem && <a href="/portal/seminars" className="rounded-lg px-2.5 py-1.5 text-neutral-700 hover:bg-neutral-100">{t("სემინარები")}</a>}
              {showComp && <a href="/portal/tournaments" className="rounded-lg px-2.5 py-1.5 text-neutral-700 hover:bg-neutral-100">{t("ტურნირები")}</a>}
            </nav>
            <div className="flex shrink-0 items-center gap-3">
              <LangSwitch />
              <span className="hidden max-w-[220px] truncate text-xs text-neutral-500 lg:block">{user.email}</span>
              <form action="/api/logout" method="post" className="hidden md:block">
                <button className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-50">{t("გასვლა")}</button>
              </form>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-6 md:px-8 md:py-8">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          <div className="mx-auto flex max-w-lg">
            {showSem && <a href="/portal/seminars" className={tab}><GraduationCap size={22} strokeWidth={1.8} />{t("სემინარები")}</a>}
            {showComp && <a href="/portal/tournaments" className={tab}><Trophy size={22} strokeWidth={1.8} />{t("ტურნირები")}</a>}
            <a href="/" target="_blank" rel="noopener" className={tab}><Globe size={22} strokeWidth={1.8} />gndsf.ge</a>
            <form action="/api/logout" method="post" className="flex flex-1">
              <button className={tab}><LogOut size={22} strokeWidth={1.8} />{t("გასვლა")}</button>
            </form>
          </div>
        </nav>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-100px)] flex-col bg-[#f6f5f3] text-neutral-900 md:min-h-screen">
      <PortalMobileNav nav={nav} userRole={t(ROLE_LABELS[user.role])} addHref={user.role === "CLUB_MANAGER" ? "/portal/athletes/new" : undefined} />
      <div className="flex w-full flex-1">
        <div className="relative z-40 hidden shrink-0 border-r border-neutral-200 bg-white md:block">
          <AdminSidebar nav={nav} userRole={t(ROLE_LABELS[user.role])} userName={user.name ?? user.email ?? ""} userEmail={user.email ?? ""} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="portal-topbar sticky top-[env(safe-area-inset-top)] z-30 hidden h-14 items-center justify-end gap-2 border-b border-neutral-200 bg-white/90 px-8 backdrop-blur md:flex">
            <a href="/" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900">
              <Globe size={15} /> gndsf.ge
              <ExternalLink size={13} className="text-neutral-400" />
            </a>
            <span className="h-5 w-px bg-neutral-200" />
            <div className="px-2"><LangSwitch /></div>
          </div>
          <main className="min-w-0 flex-1 px-4 pb-28 pt-6 md:px-8 md:py-8">
            <div className="mx-auto max-w-7xl">
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
