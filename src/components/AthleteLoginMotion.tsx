"use client";

import { useLayoutEffect } from "react";

// Soft hand-over from the native launch screen to the Athletes login page, only inside the app
// (Capacitor): the page fades in while the launch screen fades out (its fade-out is set in
// mobile-athletes/capacitor.config.json). Nothing moves, so nothing can jump. This runs before the
// launch screen is hidden (AppIntro's effect, after this layout effect), so the page starts fully
// transparent and there is no flash. Outside the app, or with reduced motion, it does nothing.
export default function AthleteLoginMotion() {
  useLayoutEffect(() => {
    try {
      const root = document.documentElement;
      if (!root.classList.contains("native-app")) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const page = document.querySelector<HTMLElement>("[data-auth-page]");
      page?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 700,
        easing: "ease-in-out",
        delay: 120,
        fill: "both",
      });
    } catch {
      /* animation is cosmetic only */
    }
  }, []);
  return null;
}
