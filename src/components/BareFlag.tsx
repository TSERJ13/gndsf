"use client";

import { useEffect } from "react";

// Pages with their own full chrome (seminar organizer panel): hide the website
// header/footer/tab bar even when we arrived here by client-side navigation
// (the root layout is not re-rendered then). See globals.css body[data-bare].
export default function BareFlag() {
  useEffect(() => {
    document.body.dataset.bare = "1";
    return () => {
      delete document.body.dataset.bare;
    };
  }, []);
  return null;
}
