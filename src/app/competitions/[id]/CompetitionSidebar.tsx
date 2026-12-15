"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { CATEGORY_LABELS, DISCIPLINE_LABELS, FORMAT_LABELS } from "@/lib/labels";
import { useT } from "@/lib/i18n/client";
import { TabLink, useCompTab } from "./tabs";

type SidebarEvent = {
  id: string;
  ageCategory: string;
  discipline: string;
  format: string;
};

// Fixed colour per age section (close to the site's reds/browns); its
// categories open in lighter shades of the same colour.
const AGE_COLORS: Record<string, { head: string; sub: [string, string] }> = {
  juvenile: { head: "#E08A2E", sub: ["#D46F3D", "#DB7C4B"] },
  junior: { head: "#D46A26", sub: ["#BF4D35", "#C65A42"] },
  youth: { head: "#C24B21", sub: ["#A5392A", "#AD4536"] },
  rising: { head: "#A8321D", sub: ["#B47533", "#BB803F"] },
  adult: { head: "#8C2220", sub: ["#8B2E3A", "#943945"] },
  proam: { head: "#711A24", sub: ["#A5864A", "#AC8F55"] },
  stage: { head: "#561525", sub: ["#774539", "#7F4E42"] },
};
const DEFAULT_COLOR = { head: "#B83A14", sub: ["#C9583A", "#CF6446"] as [string, string] };

export function CompetitionSidebar({
  events,
  activeEventId,
  competitionId,
  isInformationActive,
  isCategoriesActive = false,
  categoriesCount = 0,
  hasResults = false,
  ageGroups = [],
  activeCat = null,
  isResultsActive = false,
  defaultTab = "competitions",
}: {
  events: SidebarEvent[];
  activeEventId: string | null;
  competitionId: string;
  isInformationActive: boolean;
  isCategoriesActive?: boolean;
  categoriesCount?: number;
  hasResults?: boolean;
  ageGroups?: { key: string; label: string; items: { id: string; name: string; group: string }[] }[];
  activeCat?: string | null;
  isResultsActive?: boolean;
  defaultTab?: string;
}) {
  const t = useT();
  // Group events by age category
  const groups: Record<string, SidebarEvent[]> = {};
  events.forEach((ev) => {
    if (!groups[ev.ageCategory]) {
      groups[ev.ageCategory] = [];
    }
    groups[ev.ageCategory].push(ev);
  });

  const ageCategories = Object.keys(groups).sort(); // Basic sort, could be custom ordered if needed

  // Find which group contains the active event
  // Active state follows the address bar, so instant tab switches update it.
  const live = useCompTab(defaultTab);
  const liveCat = !live.eventId && live.tab === "competitions" ? live.cat : null;
  isInformationActive = !live.eventId && live.tab === "information";
  isResultsActive = !live.eventId && live.tab === "standings";
  isCategoriesActive = !live.eventId && live.tab === "competitions" && categoriesCount > 0 && !liveCat;
  const renderedCat = activeCat;
  activeCat = liveCat;

  const initialOpenGroup = activeEventId
    ? events.find((ev) => ev.id === activeEventId)?.ageCategory || null
    : null;

  const [openGroup, setOpenGroup] = useState<string | null>(initialOpenGroup);
  const [openAge, setOpenAge] = useState<string | null>(ageGroups.find((g) => g.items.some((c) => c.id === activeCat))?.key ?? null);

  // Sync open group if activeEventId changes from outside
  useEffect(() => {
    if (activeEventId) {
      const parent = events.find((ev) => ev.id === activeEventId)?.ageCategory;
      if (parent) setOpenGroup(parent);
    } else {
      setOpenGroup(null);
    }
  }, [activeEventId, events]);

  const toggleGroup = (group: string) => {
    setOpenGroup(openGroup === group ? null : group);
  };

  return (
    <div className="w-full md:w-[260px] shrink-0 md:sticky md:top-6 flex flex-col gap-[2px]">
      <TabLink competitionId={competitionId} tab="information" renderedCat={renderedCat}
        className={`block px-4 py-3.5 text-white text-[12px] font-bold uppercase tracking-wider hover:opacity-90 transition-opacity ${
          isInformationActive ? "bg-black" : "bg-[#3A302D]"
        }`}
      >
        Information
      </TabLink>

      {categoriesCount > 0 && (
        <TabLink competitionId={competitionId} tab="competitions" renderedCat={renderedCat}
          className={`flex items-center justify-between px-4 py-3.5 text-white text-[12px] font-bold uppercase tracking-wider hover:opacity-90 transition-opacity ${isCategoriesActive ? "bg-black" : "bg-[#3A302D]"}`}
        >
          All categories
          <span className={`rounded-full px-2 py-0.5 text-[11px] ${"bg-white/20"}`}>{categoriesCount}</span>
        </TabLink>
      )}
      {hasResults && (
        <TabLink competitionId={competitionId} tab="standings" renderedCat={renderedCat}
          className={`block px-4 py-3.5 text-white text-[12px] font-bold uppercase tracking-wider hover:opacity-90 transition-opacity ${isResultsActive ? "bg-black" : "bg-[#3A302D]"}`}
        >
          Results
        </TabLink>
      )}

      {ageGroups.map((g) => {
        const isOpen = openAge === g.key;
        const color = AGE_COLORS[g.key] ?? DEFAULT_COLOR;
        return (
          <div key={g.key} className="flex flex-col gap-[2px]">
            <div
              onClick={() => setOpenAge(isOpen ? null : g.key)}
              className={`flex cursor-pointer select-none items-center justify-between px-4 py-3.5 text-[12px] font-bold uppercase tracking-wider text-white transition hover:brightness-110 ${isOpen ? "brightness-90" : ""}`}
              style={{ backgroundColor: color.head }}
            >
              <span>{g.label}</span>
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {isOpen ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /> : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />}
              </svg>
            </div>
            {isOpen && (
              <div className="flex flex-col gap-[2px]">
                {g.items.map((c, i) => {
                  const on = activeCat === c.id;
                  return (
                    <Link
                      key={c.id}
                      href={`/competitions/${competitionId}?tab=competitions&cat=${c.id}`}
                      className="group/sub flex select-none items-center gap-3 border-l-4 py-2.5 pl-4 pr-3 transition-colors"
                      style={{
                        borderColor: on ? "#e3242b" : color.head,
                        backgroundColor: on ? color.head : `color-mix(in srgb, ${color.head} ${i % 2 ? 18 : 12}%, white)`,
                      }}
                    >
                      <span className="min-w-0 flex-1">
                        <span className={`block font-bold leading-snug ${on ? "text-[13px]" : "text-[12px]"}`} style={{ color: on ? "#fff" : color.head }}>{c.name}</span>
                        <span className={`mt-0.5 block text-[10.5px] font-medium ${on ? "text-white/80" : "text-neutral-500"}`}>{c.group}</span>
                      </span>
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover/sub:translate-x-0.5" fill="none" stroke={on ? "#fff" : color.head} strokeWidth="3"><path d="m9 18 6-6-6-6" /></svg>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}



      {ageCategories.map((ageCategory) => {
        const isOpen = openGroup === ageCategory;
        const subEvents = groups[ageCategory];
        
        return (
          <div key={ageCategory} className="flex flex-col gap-[2px]">
            {/* Group Header */}
            <div
              onClick={() => toggleGroup(ageCategory)}
              className={`flex items-center justify-between px-4 py-3.5 text-white text-[12px] font-bold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer ${
                isOpen ? "bg-black" : "bg-[#B83A14]"
              }`}
            >
              <span>{CATEGORY_LABELS[ageCategory as keyof typeof CATEGORY_LABELS] || ageCategory}</span>
              <svg 
                className={`w-3 h-3 transition-transform ${isOpen ? "rotate-180" : ""}`}
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                {isOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                )}
              </svg>
            </div>

            {/* Sub Items */}
            {isOpen && (
              <div className="flex flex-col gap-[2px]">
                {subEvents.map((ev, index) => {
                  const isSubActive = activeEventId === ev.id;
                  // Alternating yellow/gold shades, active is lighter black
                  const bgColor = isSubActive
                    ? "bg-[#3d3d3d]" // Active state is lighter black/gray
                    : index % 2 === 0
                    ? "bg-[#cda25f]" // Pale yellow/gold
                    : "bg-[#ba904c]"; // Darker yellow/gold

                  return (
                    <Link
                      href={`/competitions/${competitionId}?eventId=${ev.id}`}
                      key={ev.id}
                      className={`block px-6 py-3 text-white text-[11px] font-bold uppercase tracking-wider hover:opacity-90 transition-colors ${bgColor}`}
                    >
                      {DISCIPLINE_LABELS[ev.discipline as keyof typeof DISCIPLINE_LABELS]} {t(FORMAT_LABELS[ev.format as keyof typeof FORMAT_LABELS])}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
