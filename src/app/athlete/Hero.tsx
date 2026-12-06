import Image from "next/image";

// Red header band shared by the athlete screens. Full-bleed (also on a wide browser window),
// content is kept in the phone-width column; it draws under the status bar in the app.
export function Band({ title, children, tall = false }: { title: string; children?: React.ReactNode; tall?: boolean }) {
  return (
    <header className={`bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] px-5 pt-[calc(env(safe-area-inset-top)+18px)] text-white ${tall ? "pb-14" : "pb-6"}`}>
      <div className="mx-auto max-w-lg">
        <h1 className="text-[22px] font-bold tracking-tight">{title}</h1>
        {children}
      </div>
    </header>
  );
}

export function Avatar({ url, name, size = 64, ring = "border-white/70 bg-white/15 text-white/80" }: { url: string | null; name: string; size?: number; ring?: string }) {
  return (
    <div className={`relative shrink-0 overflow-hidden rounded-full border-2 ${ring}`} style={{ width: size, height: size }}>
      {url ? (
        <Image src={url} alt="" fill className="object-cover" unoptimized />
      ) : (
        <div className="flex h-full items-center justify-center text-2xl font-bold">{name[0]}</div>
      )}
    </div>
  );
}

export const card = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5";

export function DateChip({ date, lang, tone = "soft" }: { date: Date; lang: "ka" | "en"; tone?: "soft" | "strong" }) {
  return (
    <div className={`w-14 shrink-0 rounded-xl py-1.5 text-center ${tone === "strong" ? "bg-[#8B1E0F] text-white" : "bg-[#f6f3f1]"}`}>
      <div className={`text-[20px] font-bold leading-none tabular-nums ${tone === "strong" ? "" : "text-[#8B1E0F]"}`}>{date.getDate()}</div>
      <div className={`mt-0.5 text-[10px] font-semibold uppercase ${tone === "strong" ? "text-white/80" : "text-neutral-500"}`}>
        {new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ka-GE", { month: "short" }).format(date)}
      </div>
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 px-1 text-[12px] font-bold uppercase tracking-[0.12em] text-neutral-500">{children}</h2>;
}
