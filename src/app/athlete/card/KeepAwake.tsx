"use client";

import { useEffect, useState } from "react";

// Keeps the screen on while the card is open (Screen Wake Lock, where supported) so it does
// not lock in front of the scanner at the competition desk.
export default function KeepAwake({ hint }: { hint: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => { lock = l; setOn(true); }).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, []);
  return on ? <p className="mt-3 text-center text-[11px] text-neutral-400">{hint}</p> : null;
}
