"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";

// "Add to Wallet": Apple on iPhone / iPad / Mac, Google on Android and elsewhere.
// Inside the iPhone app a Wallet pass cannot open in the app's web view, so the
// signed link goes through wallet.gndsf.ge, which the app hands to Safari.
// The Wallet mark: a stack of coloured cards in a dark pocket.
const WalletMark = () => (
  <svg width="30" height="24" viewBox="0 0 30 24" aria-hidden>
    <rect x="1" y="1" width="28" height="22" rx="4.5" fill="#e9e9ee" />
    <rect x="3" y="3" width="24" height="5" rx="1.6" fill="#1fa7f0" />
    <rect x="3" y="6" width="24" height="5" rx="1.6" fill="#ffc229" />
    <rect x="3" y="9" width="24" height="5" rx="1.6" fill="#43c55c" />
    <rect x="3" y="12" width="24" height="5" rx="1.6" fill="#f5463e" />
    <path d="M3 14.5h6.2c.8 0 1.4.4 1.9 1.1a4.6 4.6 0 0 0 7.8 0c.5-.7 1.1-1.1 1.9-1.1H27v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z" fill="#111" />
  </svg>
);

export default function WalletButtons({ apple, google, token }: { apple: boolean; google: boolean; token: string }) {
  const t = useT();
  const [os, setOs] = useState<"apple" | "android" | "other" | null>(null);
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    const ipadOs = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    setOs(/iPhone|iPad|iPod/.test(ua) || ipadOs || /Macintosh/.test(ua) ? "apple" : /Android/.test(ua) ? "android" : "other");
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    setInApp(!!cap?.isNativePlatform?.() || /GNDSFApp/.test(ua));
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
        <a
          href={appleHref}
          aria-label={t("Apple Wallet-ში დამატება")}
          className="mx-auto flex h-[52px] w-full max-w-[300px] items-center justify-center gap-3 rounded-[12px] border border-white/20 bg-black px-5 text-white shadow-[0_6px_18px_rgba(0,0,0,.18)] transition active:scale-[0.98]"
        >
          <WalletMark />
          <span className="flex flex-col items-start leading-none">
            <span className="text-[11px] font-medium text-white/85">{t("დაამატე")}</span>
            <span className="mt-[3px] text-[17px] font-semibold tracking-[-0.01em]">Apple Wallet</span>
          </span>
        </a>
      )}
      {showGoogle && (
        <a href={`/api/wallet/google${q}`} className={btn}>
          <WalletMark />
          {t("Google Wallet-ში დამატება")}
        </a>
      )}
    </div>
  );
}
