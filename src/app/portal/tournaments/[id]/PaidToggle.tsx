"use client";

import { useOptimistic, useTransition } from "react";
import { Banknote, Check } from "lucide-react";
import { setCollected } from "../actions";

// "Brought the fee" row: tap the button to mark / unmark. It changes at once
// and saves in the background; the page does not reload.
export default function PaidToggle(props: {
  competitionId: string;
  athleteId: string;
  partnerId: string | null;
  side: "athlete" | "partner";
  done: boolean;
  name: string;
  amount: string;
}) {
  const [, start] = useTransition();
  const [on, setOn] = useOptimistic(props.done);
  const toggle = () =>
    start(async () => {
      setOn(!on);
      await setCollected(props.competitionId, props.athleteId, props.partnerId, props.side, !on);
    });
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold leading-snug text-neutral-900">{props.name}</span>
        <span className="block text-[12px] tabular-nums text-neutral-500">{props.amount}</span>
      </span>
      <button
        type="button"
        aria-pressed={on}
        onClick={toggle}
        className={`flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[13.5px] font-bold transition active:scale-95 ${
          on ? "bg-green-600 text-white shadow-sm" : "border border-neutral-300 bg-white text-neutral-700"
        }`}
      >
        {on ? <Check size={17} strokeWidth={3} /> : <Banknote size={17} />}
        {on ? "მოიტანა" : "მოიტანა?"}
      </button>
    </div>
  );
}
