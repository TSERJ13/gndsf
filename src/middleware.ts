import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

// /portal and /cabinet are guarded by the `authorized` callback (auth.config.ts).
// /athlete is the separate "GNDSF Athletes" app: it needs a signed-in athlete (the page
// itself checks the role) and is rendered without the website header/footer — the root
// layout looks at the x-athlete-app request header set here.
export default auth((req) => {
  const path = req.nextUrl.pathname;
  // Seminar organizers get a bare shell (no website header/footer, no back-office menu)
  if (path.startsWith("/portal") && (req.auth?.user as { role?: string } | undefined)?.role === "SEMINAR_ORGANIZER") {
    const headers = new Headers(req.headers);
    headers.set("x-bare-shell", "1");
    return NextResponse.next({ request: { headers } });
  }
  // Back office: its own app shell (no website footer; no website header on desktop)
  if (path.startsWith("/portal")) {
    const headers = new Headers(req.headers);
    headers.set("x-portal-shell", "1");
    return NextResponse.next({ request: { headers } });
  }
  // Secret read-only seminar link: bare shell, never indexed
  if (path.startsWith("/share/") || path.startsWith("/schedule/") || path.startsWith("/seminar-calendar/")) {
    const headers = new Headers(req.headers);
    headers.set("x-bare-shell", "1");
    const res = NextResponse.next({ request: { headers } });
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("Referrer-Policy", "no-referrer");
    return res;
  }
  // Public readable calendar link /seminars/<slug>/calendar: bare shell, indexable
  if (/^\/seminars\/[^/]+\/calendar\/?$/.test(path)) {
    const headers = new Headers(req.headers);
    headers.set("x-bare-shell", "1");
    return NextResponse.next({ request: { headers } });
  }
  if (!path.startsWith("/athlete")) return;
  const open = path === "/athlete/login";
  if (!req.auth?.user && !open) {
    return NextResponse.redirect(new URL("/athlete/login", req.nextUrl.origin));
  }
  const headers = new Headers(req.headers);
  headers.set("x-athlete-app", "1");
  return NextResponse.next({ request: { headers } });
});

export const config = {
  matcher: ["/portal/:path*", "/cabinet/:path*", "/athlete/:path*", "/share/:path*", "/schedule/:path*", "/seminar-calendar/:path*", "/seminars/:slug/calendar"],
};
