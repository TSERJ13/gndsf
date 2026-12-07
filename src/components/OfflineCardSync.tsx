"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Runs only inside the GNDSF Athletes app (Capacitor). It keeps a copy of the athlete's card in the
// phone's storage so the app's offline screen can still show it. On the website, or in an app build
// without the Preferences plugin, it does nothing.
type Prefs = {
  get: (o: { key: string }) => Promise<{ value: string | null }>;
  set: (o: { key: string; value: string }) => Promise<void>;
  remove: (o: { key: string }) => Promise<void>;
};

const KEY = "gndsf_offline_card";
const FRESH_MS = 6 * 3600 * 1000;

export default function OfflineCardSync() {
  const pathname = usePathname();

  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; Plugins?: Record<string, unknown> } }).Capacitor;
    if (!cap?.isNativePlatform?.()) return;
    const prefs = cap.Plugins?.Preferences as Prefs | undefined;
    if (!prefs) return;

    let cancelled = false;
    (async () => {
      try {
        // signed out: nothing may stay on the phone
        if (pathname.startsWith("/athlete/login")) { await prefs.remove({ key: KEY }); return; }

        const { value } = await prefs.get({ key: KEY });
        let savedAt = 0;
        try { savedAt = value ? Number(JSON.parse(value).savedAt) || 0 : 0; } catch { /* corrupted: refresh */ }
        const stale = Date.now() - savedAt > FRESH_MS;
        if (!stale && pathname !== "/athlete/card") return;

        const res = await fetch("/api/athlete/card-snapshot", { credentials: "include", cache: "no-store" });
        if (cancelled) return;
        if (res.status === 401) { await prefs.remove({ key: KEY }); return; }
        if (!res.ok) return;
        await prefs.set({ key: KEY, value: JSON.stringify(await res.json()) });
      } catch { /* offline or plugin missing: keep what is stored */ }
    })();
    return () => { cancelled = true; };
  }, [pathname]);

  return null;
}
