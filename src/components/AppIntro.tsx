"use client";

import { useEffect } from "react";

// Branded intro that runs only inside the GNDSF mobile app (Capacitor), once per
// launch. The native launch screen is the same white page with a pale logo; here the
// logo fills with colour from the bottom up, the name fades in, then the page appears.
// All timing is CSS (see globals.css), so it can never get stuck waiting for JS.
export const INTRO_BOOT_SCRIPT = `try{var c=window.Capacitor;if(c&&c.isNativePlatform&&c.isNativePlatform()&&!sessionStorage.getItem("gndsf_intro")){sessionStorage.setItem("gndsf_intro","1");document.documentElement.classList.add("show-intro")}}catch(e){}`;

export default function AppIntro() {
  useEffect(() => {
    // hand over from the native launch screen to this (identical-looking) overlay
    const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, { hide?: () => void }> } }).Capacitor;
    cap?.Plugins?.SplashScreen?.hide?.();
  }, []);

  return (
    <div id="app-intro" aria-hidden="true">
      <div className="intro-logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="intro-gray" src="/brand/intro-logo-gray.png" alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="intro-color" src="/brand/intro-logo.png" alt="" />
      </div>
      <div className="intro-name">
        <span>GNDSF</span>
        <i />
      </div>
    </div>
  );
}
