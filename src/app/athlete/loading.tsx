// Shown instantly while a tab loads its data, so a tap never feels frozen.
export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="h-24 bg-gradient-to-b from-[#8B1E0F] to-[#4A0E05]" />
      <div className="mx-auto max-w-lg space-y-3 px-4 pt-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl bg-white shadow-sm ring-1 ring-black/5" />
        ))}
      </div>
    </div>
  );
}
