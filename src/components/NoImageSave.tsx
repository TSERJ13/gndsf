"use client";

import { useEffect } from "react";

// Photos cannot be saved: the right-click / long-press menu and dragging are
// blocked on images everywhere (globals.css covers the iOS long-press menu).
export default function NoImageSave() {
  useEffect(() => {
    const isMedia = (t: EventTarget | null) => t instanceof Element && !!t.closest("img, picture, video, svg image, [data-protect]");
    const block = (e: Event) => {
      if (isMedia(e.target)) e.preventDefault();
    };
    document.addEventListener("contextmenu", block);
    document.addEventListener("dragstart", block);
    return () => {
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("dragstart", block);
    };
  }, []);
  return null;
}
