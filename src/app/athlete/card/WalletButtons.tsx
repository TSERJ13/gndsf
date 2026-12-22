"use client";

import { useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// "Add to Wallet": Apple on iPhone / iPad / Mac, Google on Android and elsewhere.
// Inside the iPhone app a Wallet pass cannot open in the app's web view, so the
// signed link goes through wallet.gndsf.ge, which the app hands to Safari.
export default function WalletButtons({ apple, google, token }: { apple: boolean; google: boolean; token: string }) {
  const t = useT();
  const [os, setOs] = useState<"apple" | "android" | "other" | null>(null);
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    const ipadOs = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    setOs(/iPhone|iPad|iPod/.test(ua) || ipadOs || /Macintosh/.test(ua) ? "apple" : /Android/.test(ua) ? "android" : "other");
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    setInApp(!!cap?.isNativePlatform?.());
  }, []);
  if (!os) return null;
  const showApple = apple && os === "apple";
  const showGoogle = google && os !== "apple";
  if (!showApple && !showGoogle) return null;
  const q = `?t=${encodeURIComponent(token)}`;
  const appleHref = inApp ? `https://wallet.gndsf.ge/api/wallet/apple${q}` : `/api/wallet/apple${q}`;
  const btn = "flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-black text-[14.5px] font-semibold text-white shadow-sm transition active:scale-[0.98]";
  return (
    <div className="mt-4 space-y-2">
      {showApple && (
        <a href={appleHref} className={btn}>
          <Wallet size={19} />
          {t("Apple Wallet-ში დამატება")}
        </a>
      )}
      {showGoogle && (
        <a href={`/api/wallet/google${q}`} className={btn}>
          <Wallet size={19} />
          {t("Google Wallet-ში დამატება")}
        </a>
      )}
    </div>
  );
}
