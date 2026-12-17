"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// The root layout is not re-rendered on client-side navigation, so the back-office
// "app shell" (no website footer, no website header on desktop) is driven by a body
// attribute that follows the current path. See globals.css (body[data-portal]).
export default function PortalFlag() {
  const path = usePathname();
  useEffect(() => {
    if (path.startsWith("/portal")) document.body.dataset.portal = "1";
    else delete document.body.dataset.portal;
  }, [path]);
  return null;
}
