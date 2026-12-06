"use client";

import { useLayoutEffect } from "react";

// Smooth hand-over from the native launch screen to the Athletes login page, only inside the app
// (Capacitor). The launch screen shows the logo big in the middle of the screen; here the login
// logo starts exactly there (same size, same place) and glides up into its position while the rest
// of the page fades in underneath. Runs before the launch screen is hidden (that happens in
// AppIntro's effect, after this layout effect), so there is never a visible jump.
// Outside the app, or with reduced motion, it does nothing.
export default function AthleteLoginMotion() {
  useLayoutEffect(() => {
    try {
      const root = document.documentElement;
      if (!root.classList.contains("native-app")) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const ease = "cubic-bezier(0.22, 0.8, 0.25, 1)";
      const logo = document.querySelector<HTMLElement>("[data-login-logo]");
      if (logo) {
        const r = logo.getBoundingClientRect();
        if (r.height > 0) {
          const dy = window.innerHeight / 2 - (r.top + r.height / 2);
          // the launch screen image is a square scaled to cover the screen; the logo is 26% of it
          const s = (0.26 * window.innerHeight) / r.height;
          logo.animate(
            [{ transform: `translateY(${dy}px) scale(${s})` }, { transform: "translateY(0) scale(1)" }],
            { duration: 800, easing: ease, delay: 150, fill: "both" },
          );
        }
      }
      document.querySelectorAll<HTMLElement>("[data-login-fade]").forEach((el, i) => {
        el.animate(
          [
            { opacity: 0, transform: "translateY(14px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 600, easing: ease, delay: 550 + i * 60, fill: "both" },
        );
      });
    } catch {
      /* animation is cosmetic only */
    }
  }, []);
  return null;
}
