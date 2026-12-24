import Link from "next/link";
import { clubName } from "@/lib/clubName";
import { entryName } from "@/lib/tournament";
import { categoryPoints, roundLabel } from "@/lib/compPoints";

type P = { firstName: string; lastName: string } | null;
type Row = {
  id: string;
  athleteId: string | null;
  partnerId?: string | null;
  athlete: P;
  partner: P;
  proName: string | null;
  guestName: string | null;
  guestClub: string | null;
  club: { name: string; nameEn?: string | null; nameLang?: string | null } | null;
  startNumber: number | null;
  place: number | null;
  placeTo: number | null;
  round: string | null;
};

const MEDAL: Record<number, string> = {
  1: "bg-gradient-to-br from-[#f3cf55] to-[#c99a12] text-white shadow-[0_1px_3px_rgba(201,154,18,.5)]",
  2: "bg-gradient-to-br from-[#d9dadc] to-[#9a9da1] text-white shadow-[0_1px_3px_rgba(120,120,120,.5)]",
  3: "bg-gradient-to-br from-[#d99a62] to-[#a0602c] text-white shadow-[0_1px_3px_rgba(160,96,44,.5)]",
};

export function CategoryResults({
  category,
  rows,
  base,
  labels,
}: {
  category: { format: string; name: string; group: string; rated?: boolean; dances?: string };
  rows: Row[];
  base: number;
  labels: { who: string; club: string; start: string };
}) {
  const n = rows.length;
  const rounds: { name: string; rows: Row[] }[] = [];
  for (const r of rows) {
    const name = roundLabel(r.place ?? 0, r.round);
    const last = rounds[rounds.length - 1];
    if (last && last.name === name) last.rows.push(r);
    else rounds.push({ name, rows: [r] });
  }
  return (
    <div className="space-y-10">
      {rounds.map((rd) => (
        <section key={rd.name}>
          <h3 className="mb-3 flex items-baseline gap-3 text-[22px] font-extrabold uppercase tracking-tight text-black md:text-[26px]">
            {rd.name}
            <span className="text-[12px] font-semibold normal-case tracking-normal text-gray-400">{rd.rows.length}</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[15px]">
              <thead>
                <tr className="border-b-2 border-[#c8923a]/60 text-[13px] text-black">
                  <th className="w-14 px-3 py-2.5"></th>
                  <th className="px-3 py-2.5 font-bold">{labels.who}</th>
                  <th className="px-3 py-2.5 font-bold">{labels.club}</th>
                  <th className="w-24 whitespace-nowrap px-3 py-2.5 text-center font-bold">{labels.start}</th>
                  <th className="w-16 px-3 py-2.5 text-center font-bold">Base</th>
                  <th className="w-16 px-3 py-2.5 text-center font-bold">Points</th>
                </tr>
              </thead>
              <tbody>
                {rd.rows.map((r, i) => {
                  const place = r.place ?? 0;
                  const pts = place ? categoryPoints(category, place, n) : null;
                  return (
                    <tr key={r.id} className={`border-b border-[#c8923a]/30 transition-colors hover:bg-[#c8923a]/10 ${i % 2 ? "bg-white" : "bg-[#f6f4f1]"}`}>
                      <td className="px-3 py-3">
                        {MEDAL[place] && !r.placeTo ? (
                          <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold ${MEDAL[place]}`}>{place}</span>
                        ) : (
                          <span className="tabular-nums text-[#c8923a]">{r.placeTo ? `${place}-${r.placeTo}` : place}.</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <Names r={r} />
                      </td>
                      <td className="px-3 py-3 text-gray-700">{clubName(r.club) || r.guestClub || "—"}</td>
                      <td className="px-3 py-3 text-center tabular-nums text-gray-800">{r.startNumber ?? "—"}</td>
                      <td className="px-3 py-3 text-center tabular-nums text-gray-500">{base.toFixed(1)}</td>
                      <td className="px-3 py-3 text-center font-bold tabular-nums text-black">{pts ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

// Each registered dancer links to their profile; guests and pros stay plain text.
function Names({ r }: { r: Row }) {
  if (r.guestName) return <span className="text-[#c8923a]">{entryName(r)}</span>;
  const nm = (p: P) => (p ? `${p.firstName} ${p.lastName}` : "");
  const parts: { id: string | null; name: string }[] = [
    { id: r.athleteId, name: nm(r.athlete) },
    { id: r.partnerId ?? null, name: nm(r.partner) },
    { id: null, name: r.proName ?? "" },
  ].filter((x) => x.name);
  return (
    <span className="text-[#c8923a]">
      {parts.map((x, i) => (
        <span key={i}>
          {i > 0 && " - "}
          {x.id ? <Link href={`/athletes/${x.id}`} className="hover:underline">{x.name}</Link> : x.name}
        </span>
      ))}
    </span>
  );
}
