"use client";

// Instant tab switching on the competition page. Every panel is rendered by
// the server once; switching only changes ?tab= in the address bar (no new
// request, no jump to the top). The categories panel is the one exception:
// it was rendered for one ?cat=, so moving to a different category view
// falls back to a normal navigation.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

export function useCompTab(defaultTab: string) {
  const sp = useSearchParams();
  return { tab: sp.get("tab") ?? defaultTab, cat: sp.get("cat"), eventId: sp.get("eventId") };
}

export function TabPanel({ name, defaultTab, children }: { name: string; defaultTab: string; children: ReactNode }) {
  const { tab, eventId } = useCompTab(defaultTab);
  if (eventId || tab !== name) return null;
  return <>{children}</>;
}

export function TabLink({
  competitionId,
  tab,
  renderedCat,
  className,
  children,
}: {
  competitionId: string;
  tab: string;
  renderedCat: string | null;
  className: string;
  children: ReactNode;
}) {
  const href = `/competitions/${competitionId}?tab=${tab}`;
  const sp = useSearchParams();
  // The categories panel on the page shows `renderedCat`; the list needs cat=null.
  const needsServer = !!sp.get("eventId") || (tab === "competitions" && renderedCat !== null);
  return (
    <Link
      href={href}
      scroll={false}
      className={className}
      onClick={(e) => {
        if (needsServer || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        window.history.pushState(null, "", href);
      }}
    >
      {children}
    </Link>
  );
}

export function TabBar({ competitionId, defaultTab, renderedCat, items }: { competitionId: string; defaultTab: string; renderedCat: string | null; items: { key: string; label: string }[] }) {
  const { tab, eventId } = useCompTab(defaultTab);
  if (eventId) return null;
  return (
    <div className="mb-8 flex gap-1 rounded-xl bg-neutral-100 p-1 md:gap-0 md:rounded-none md:border-b md:border-gray-300 md:bg-transparent md:p-0">
      {items.map(({ key, label }) => (
        <TabLink
          key={key}
          competitionId={competitionId}
          tab={key}
          renderedCat={renderedCat}
          className={`min-w-0 flex-1 truncate rounded-lg px-1 py-2 text-center text-[12px] transition-colors min-[375px]:text-[13.5px] md:flex-none md:rounded-none md:px-6 md:py-2.5 md:text-[15px] ${
            tab === key
              ? "bg-white font-bold text-black shadow-sm md:-mb-px md:border md:border-b-0 md:border-t-2 md:border-gray-300 md:border-t-gray-300 md:shadow-none"
              : "font-medium text-gray-500 hover:text-black"
          }`}
        >
          {label}
        </TabLink>
      ))}
    </div>
  );
}
