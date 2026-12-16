"use client";

import { useOptimistic, useTransition } from "react";
import { Banknote } from "lucide-react";
import { setCollected } from "../actions";

// "Brought the fee" switch. Flips at once and saves in the background, so
// the page does not reload.
export default function PaidToggle(props: {
  competitionId: string;
  athleteId: string;
  partnerId: string | null;
  side: "athlete" | "partner";
  done: boolean;
  name: string;
  amount: string;
}) {
  const [pending, start] = useTransition();
  const [on, setOn] = useOptimistic(props.done);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() =>
        start(async () => {
          setOn(!on);
          await setCollected(props.competitionId, props.athleteId, props.partnerId, props.side, !on);
        })
      }
      className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition active:scale-[0.99] ${on ? "border-green-600 bg-green-50" : "border-neutral-200 bg-white"} ${pending ? "opacity-80" : ""}`}
    >
      <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${on ? "bg-green-600" : "bg-neutral-300"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-neutral-900">{props.name}</span>
        <span className={`flex items-center gap-1 text-[11.5px] tabular-nums ${on ? "font-semibold text-green-700" : "text-neutral-500"}`}>
          <Banknote size={13} className="shrink-0" />
          {on ? "მოიტანა" : "არ მოუტანია"} · {props.amount}
        </span>
      </span>
    </button>
  );
}
