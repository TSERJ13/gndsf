// Shown instantly while a tab loads its data: just the red band and a small spinner,
// no empty boxes.
export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="h-[calc(env(safe-area-inset-top)+72px)] bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05]" />
      <div className="flex justify-center pt-24">
        <span className="h-7 w-7 animate-spin rounded-full border-[3px] border-[#8B1E0F]/20 border-t-[#8B1E0F]" />
      </div>
    </div>
  );
}
