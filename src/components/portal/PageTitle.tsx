import type { LucideIcon } from "lucide-react";

// Consistent heading for every portal page: icon chip + title (+ count, subtitle, action on the right).
export default function PageTitle({
  icon: Icon,
  children,
  action,
  subtitle,
  count,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
  action?: React.ReactNode;
  subtitle?: React.ReactNode;
  count?: number;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#8B1E0F]/10 text-[#8B1E0F]">
          <Icon size={22} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[24px] font-bold leading-tight text-neutral-900">
            {children}
            {count !== undefined && <span className="ml-2 text-[17px] font-semibold tabular-nums text-neutral-400">{count}</span>}
          </h1>
          {subtitle && <p className="mt-0.5 max-w-3xl text-[13px] leading-snug text-neutral-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}
