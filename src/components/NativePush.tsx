"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Runs only inside the GNDSF mobile app (Capacitor). On the normal website
// window.Capacitor does not exist and this component does nothing.
type Cap = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: Record<string, any>;
};

let lastToken: string | null = null;
const post = (token: string, platform: string) =>
  fetch("/api/push/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, platform, app: location.pathname.startsWith("/athlete") ? "athletes" : "main" }),
    credentials: "include",
  }).catch(() => {});

export default function NativePush() {
  const pathname = usePathname();

  // Re-link the device after login / logout (the layout is not re-mounted on client navigation).
  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: Cap }).Capacitor;
    if (lastToken && cap?.isNativePlatform?.()) post(lastToken, cap.getPlatform?.() === "ios" ? "ios" : "android");
  }, [pathname]);

  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: Cap }).Capacitor;
    if (!cap?.isNativePlatform?.()) return;
    const push = cap.Plugins?.PushNotifications;
    if (!push) return;
    const platform = cap.getPlatform?.() === "ios" ? "ios" : "android";
    const handles: { remove?: () => void }[] = [];
    let cancelled = false;

    const register = (token: string) => {
      lastToken = token;
      return post(token, platform);
    };

    (async () => {
      try {
        handles.push(await push.addListener("registration", (t: { value: string }) => register(t.value)));
        handles.push(
          await push.addListener("pushNotificationActionPerformed", (a: { notification?: { data?: { url?: string } } }) => {
            const url = a?.notification?.data?.url;
            if (url && url.startsWith("/")) window.location.href = url;
          }),
        );
        // while the intro animation plays, let it start before the system dialog covers it
        if (document.documentElement.classList.contains("show-intro")) await new Promise((r) => setTimeout(r, 1500));
        let perm = await push.checkPermissions();
        if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") perm = await push.requestPermissions();
        if (perm.receive === "granted" && !cancelled) await push.register();
      } catch (e) {
        console.error("push init failed", e);
      }
    })();

    return () => {
      cancelled = true;
      handles.forEach((h) => h.remove?.());
    };
  }, []);
  return null;
}
