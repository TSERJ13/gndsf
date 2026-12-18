"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// The root layout is not re-rendered on client-side navigation, so the back-office
// "app shell" (no website footer, no website header on desktop) is driven by a body
// attribute that follows the current path. See globals.css (body[data-portal]).
export default function PortalFlag({ club = false }: { club?: boolean }) {
  const path = usePathname();
  useEffect(() => {
    const b = document.body.dataset;
    if (path.startsWith("/portal")) {
      b.portal = "1";
      if (club) b.portalClub = "1";
    } else {
      delete b.portal;
      delete b.portalClub;
    }
  }, [path, club]);
  return null;
}
