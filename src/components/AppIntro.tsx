"use client";

import { useEffect } from "react";

// Branded intro that runs only inside the GNDSF mobile app (Capacitor), once per
// launch. The native launch screen is a plain white page; here the
// logo fills with colour from the bottom up, the name fades in, then the page appears.
// All timing is CSS (see globals.css), so it can never get stuck waiting for JS.
export const INTRO_BOOT_SCRIPT = `try{var c=window.Capacitor;if((c&&c.isNativePlatform&&c.isNativePlatform())||/GNDSFApp/.test(navigator.userAgent)){var h=document.documentElement;h.classList.add("native-app");if(!/^\\/athlete(\\/|$)/.test(location.pathname)&&!sessionStorage.getItem("gndsf_intro")){sessionStorage.setItem("gndsf_intro","1");h.classList.add("show-intro")}document.addEventListener("DOMContentLoaded",function(){var m=document.querySelector('meta[name="viewport"]');if(m)m.setAttribute("content","width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover")})}}catch(e){}`;

// Runs right after the overlay markup: hides the native launch screen as soon as the logo
// image is loaded (not after hydration) and starts the animation from that moment.
export const INTRO_READY_SCRIPT = `try{var h=document.documentElement;if(h.classList.contains("show-intro")){var c=window.Capacitor,g=document.querySelector("#app-intro .intro-color"),d=false;var go=function(){if(d)return;d=true;h.classList.add("intro-go");try{c.Plugins.SplashScreen.hide()}catch(e){}};if(g&&!g.complete){g.addEventListener("load",go);g.addEventListener("error",go);setTimeout(go,1500)}else go()}}catch(e){}`;

export default function AppIntro() {
  useEffect(() => {
    // fallback: if the inline ready-script did not run, still hand over from the native launch screen
    const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, { hide?: () => void }> } }).Capacitor;
    document.documentElement.classList.add("intro-go");
    cap?.Plugins?.SplashScreen?.hide?.();
  }, []);

  return (
    <div id="app-intro" aria-hidden="true">
      <div className="intro-logo">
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
