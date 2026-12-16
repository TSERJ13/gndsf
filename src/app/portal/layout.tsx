import { requireBackoffice, REGISTRY_ADMINS, can } from "@/lib/rbac";
import { db } from "@/lib/db";
import AdminSidebar from "@/components/portal/AdminSidebar";
import PortalMobileNav from "@/components/portal/PortalMobileNav";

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
  const user = await requireBackoffice();
  const organizerOnly = user.role === "SEMINAR_ORGANIZER";
  const isRegistryAdmin = REGISTRY_ADMINS.includes(user.role);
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

  // Moved "ფოსტა" higher up below the main dashboard
  const nav = [
    { href: "/portal", label: "დაფა", show: !organizerOnly },
    { href: "/portal/workspace", label: "სამუშაო სივრცე", show: !organizerOnly },
    { group: "განაცხადები", href: "/portal/e-cards", label: pendingEcards > 0 ? `E-Cards (${pendingEcards})` : "E-Cards", show: can(user, "ECARD_REVIEW") },
    {
      group: "განაცხადები",
      href: "/portal/club-registrations",
      label: pendingSignups > 0 ? `სტუდიის მოთხოვნები (${pendingSignups})` : "სტუდიის მოთხოვნები",
      show: canReviewSignups,
    },
    { group: "განაცხადები", href: "/portal/edit-requests", label: "პროფილის მოთხოვნები", show: can(user, "ATHLETE_EDIT_REVIEW") },
    { group: "განაცხადები", href: "/portal/transfers", label: "ტრანსფერები", show: isRegistryAdmin || user.role === "CLUB_MANAGER" },
    {
      group: "სპორტი",
      href: pendingAthletes > 0 ? "/portal/athletes?status=PENDING" : "/portal/athletes",
      label: pendingAthletes > 0 ? `ათლეტები (${pendingAthletes} განხილვაში)` : "ათლეტები",
      show: isRegistryAdmin || user.role === "CLUB_MANAGER",
    },
    { group: "სპორტი", href: "/portal/partnerships", label: "წყვილები", show: isRegistryAdmin || user.role === "CLUB_MANAGER" },
    { group: "სპორტი", href: "/portal/solo", label: "სოლო", show: isRegistryAdmin || user.role === "CLUB_MANAGER" },
    { group: "სპორტი", href: "/portal/clubs", label: "კლუბები", show: isRegistryAdmin },
    { group: "სპორტი", href: "/portal/competitions", label: "შეჯიბრებები", show: isRegistryAdmin },
    { group: "სპორტი", href: "/portal/tournaments", label: "ტურნირები", show: user.role === "CLUB_MANAGER" },
    { group: "სპორტი", href: "/portal/payments", label: "გადახდები", show: user.role === "CLUB_MANAGER" },
    { group: "სპორტი", href: "/portal/seminars", label: "სემინარები", show: can(user, "SEMINAR_MANAGE") || can(user, "SEMINAR_ORGANIZE") },
    { group: "საიტი", href: "/portal/news", label: "სიახლეები", show: isRegistryAdmin },
    { group: "საიტი", href: "/portal/calendar", label: "კალენდარი", show: isRegistryAdmin },
    { group: "საიტი", href: "/portal/documents", label: "დოკუმენტები", show: isRegistryAdmin },
    { group: "საიტი", href: "/portal/push", label: "აპის შეტყობინებები", show: isRegistryAdmin },
    { group: "სისტემა", href: "/portal/users", label: "მომხმარებლები", show: can(user, "USER_MANAGE") },
    { group: "სისტემა", href: "/portal/settings", label: "პარამეტრები", show: can(user, "SETTINGS_ACCESS") },
  ].filter((n) => n.show);


  if (organizerOnly) {
    return (
      <div className="min-h-screen bg-[#f6f5f3] text-neutral-900">
        <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
            <div className="flex min-w-0 items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-header@2x.png" alt="GNDSF" className="h-8 w-auto" />
              <div className="hidden min-w-0 leading-tight sm:block">
                <div className="text-sm font-semibold">GNDSF</div>
                <div className="truncate text-[11px] text-neutral-500">ორგანიზატორი</div>
              </div>
            </div>
            <nav className="flex items-center gap-1 text-sm font-medium">
              <a href="/portal/seminars" className="rounded-lg px-2.5 py-1.5 text-neutral-700 hover:bg-neutral-100">სემინარები</a>
              <a href="/portal/tournaments" className="rounded-lg px-2.5 py-1.5 text-neutral-700 hover:bg-neutral-100">ტურნირები</a>
            </nav>
            <div className="flex items-center gap-3">
              <span className="hidden max-w-[220px] truncate text-xs text-neutral-500 sm:block">{user.email}</span>
              <form action="/api/logout" method="post">
                <button className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-50">გასვლა</button>
              </form>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f5f3] text-neutral-900 flex flex-col">
      <PortalMobileNav nav={nav} userRole={ROLE_LABELS[user.role]} addHref={user.role === "CLUB_MANAGER" ? "/portal/athletes/new" : undefined} />
      <div className="flex w-full flex-1">
        <div className="shrink-0 bg-white border-r border-neutral-200 hidden md:block md:min-h-[calc(100vh-100px)] lg:min-h-[calc(100vh-190px)]">
          <AdminSidebar nav={nav} userRole={ROLE_LABELS[user.role]} />
        </div>
        <main className="min-w-0 flex-1 px-4 pb-28 pt-6 md:px-8 md:py-8">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
