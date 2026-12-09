import type { LucideIcon } from "lucide-react";

// Consistent heading for every portal page: round icon chip + title (+ optional action on the right).
export default function PageTitle({
  icon: Icon,
  children,
  action,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
          <Icon size={22} />
        </span>
        <h1 className="min-w-0 text-[24px] font-bold leading-tight text-neutral-900">{children}</h1>
      </div>
      {action}
    </div>
  );
}
