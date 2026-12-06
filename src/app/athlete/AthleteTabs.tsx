"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: "home" | "card" | "rating" | "trophy" | "user" };

const ICONS: Record<Item["icon"], React.ReactNode> = {
  home: <path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  card: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3 10h18M7 15h4" /></>,
  rating: <path d="M4 20V10m6 10V4m6 16v-7m4 7H2" />,
  trophy: <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
};

// Bottom tab bar of the Athletes app (hidden on the sign-in screen).
export default function AthleteTabs({ items }: { items: Item[] }) {
  const path = usePathname();
  if (path === "/athlete/login") return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl" aria-label="Tabs">
      <ul className="mx-auto flex max-w-lg">
        {items.map((it) => {
          const on = it.href === "/athlete" ? path === "/athlete" : path.startsWith(it.href);
          return (
            <li key={it.href} className="flex-1">
              <Link href={it.href} className={`flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-semibold ${on ? "text-[#8B1E0F]" : "text-neutral-500"}`}>
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">{ICONS[it.icon]}</svg>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
