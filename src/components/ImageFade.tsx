"use client";

// Site-wide: any image that is still loading stays invisible and fades in when ready,
// so logos and photos never pop in. Already-loaded (cached) images are left alone.
import { useEffect } from "react";

export default function ImageFade() {
  useEffect(() => {
    const prep = (img: HTMLImageElement) => {
      if (img.dataset.fade || img.complete) return;
      img.dataset.fade = "1";
      img.style.opacity = "0";
      img.style.transition = "opacity 500ms ease";
      const show = () => { img.style.opacity = ""; };
      img.addEventListener("load", show, { once: true });
      img.addEventListener("error", show, { once: true });
    };
    const scan = (root: ParentNode) => root.querySelectorAll("img").forEach(prep);
    scan(document);
    const mo = new MutationObserver((list) => {
      for (const m of list) m.addedNodes.forEach((n) => {
        if (n instanceof HTMLImageElement) prep(n);
        else if (n instanceof Element) scan(n);
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return null;
}
