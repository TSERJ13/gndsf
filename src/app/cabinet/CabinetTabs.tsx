"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string };

// Section tabs of the athlete cabinet. Scrolls sideways on a narrow phone.
export default function CabinetTabs({ items }: { items: Item[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Cabinet" className="sticky top-0 z-30 border-b border-black/10 bg-white/95 backdrop-blur">
      <ul className="mx-auto flex max-w-2xl gap-1 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((it) => {
          const on = it.href === "/cabinet" ? path === "/cabinet" : path.startsWith(it.href);
          return (
            <li key={it.href} className="shrink-0">
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`block whitespace-nowrap border-b-[3px] px-3.5 py-3 text-[14px] font-semibold ${
                  on ? "border-[#8B1E0F] text-[#8B1E0F]" : "border-transparent text-neutral-500"
                }`}
              >
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
