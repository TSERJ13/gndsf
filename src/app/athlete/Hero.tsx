import Image from "next/image";

// Red header band shared by the athlete screens (draws under the status bar).
export function Band({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05] px-5 pb-6 pt-[calc(env(safe-area-inset-top)+18px)] text-white">
      <h1 className="text-[22px] font-bold tracking-tight">{title}</h1>
      {children}
    </header>
  );
}

export function Avatar({ url, name, size = 64 }: { url: string | null; name: string; size?: number }) {
  return (
    <div className="relative shrink-0 overflow-hidden rounded-full border-2 border-white/70 bg-white/15" style={{ width: size, height: size }}>
      {url ? (
        <Image src={url} alt="" fill className="object-cover" unoptimized />
      ) : (
        <div className="flex h-full items-center justify-center text-2xl font-bold text-white/80">{name[0]}</div>
      )}
    </div>
  );
}

export const card = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5";
