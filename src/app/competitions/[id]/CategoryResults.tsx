import Link from "next/link";
import { entryName } from "@/lib/tournament";
import { categoryPoints, roundLabel } from "@/lib/compPoints";

type P = { firstName: string; lastName: string } | null;
type Row = {
  id: string;
  athleteId: string | null;
  athlete: P;
  partner: P;
  proName: string | null;
  guestName: string | null;
  guestClub: string | null;
  club: { name: string } | null;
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
  category: { format: string; name: string; group: string };
  rows: Row[];
  base: number;
  labels: { who: string; club: string; start: string };
}) {
  const n = rows.length;
  let lastRound = "";
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[14px]">
        <thead className="border-b border-gray-200 bg-gray-50">
          <tr>
            <th className="w-14 px-3 py-3 text-center font-bold text-black"></th>
            <th className="px-3 py-3 font-bold text-black">{labels.who}</th>
            <th className="px-3 py-3 font-bold text-black">{labels.club}</th>
            <th className="px-3 py-3 text-center font-bold text-black">{labels.start}</th>
            <th className="px-3 py-3 text-center font-bold text-black">Base</th>
            <th className="px-3 py-3 text-center font-bold text-black">Points</th>
          </tr>
        </thead>
        <tbody className="bg-white">
          {rows.map((r) => {
            const place = r.place ?? 0;
            const round = roundLabel(place, r.round);
            const header = round !== lastRound;
            lastRound = round;
            const pts = place ? categoryPoints(category, place, n) : null;
            return [
              header && (
                <tr key={`${r.id}-h`} className="border-y border-gray-200 bg-[#f7f3f1]">
                  <td colSpan={6} className="px-3 py-2 text-[12px] font-bold uppercase tracking-wider text-[#8b1520]">{round}</td>
                </tr>
              ),
              <tr key={r.id} className="border-b border-gray-100 transition-colors hover:bg-gray-50">
                <td className="px-3 py-3 text-center">
                  {MEDAL[place] && !r.placeTo ? (
                    <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold ${MEDAL[place]}`}>{place}</span>
                  ) : (
                    <span className="font-medium tabular-nums text-[#c8923a]">{r.placeTo ? `${place}-${r.placeTo}` : place}.</span>
                  )}
                </td>
                <td className="px-3 py-3 font-bold">
                  {r.athleteId && !r.partner ? (
                    <Link href={`/athletes/${r.athleteId}`} className="text-[#c8923a] hover:underline">{entryName(r)}</Link>
                  ) : (
                    <span className="text-[#c8923a]">{entryName(r)}</span>
                  )}
                </td>
                <td className="px-3 py-3 text-gray-600">{r.club?.name ?? r.guestClub ?? "—"}</td>
                <td className="px-3 py-3 text-center tabular-nums text-gray-800">{r.startNumber ?? "—"}</td>
                <td className="px-3 py-3 text-center tabular-nums text-gray-800">{base.toFixed(1)}</td>
                <td className="px-3 py-3 text-center font-bold tabular-nums text-black">{pts ?? "—"}</td>
              </tr>,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
