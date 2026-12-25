import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The website's old athlete cabinet is gone: athletes use the same screens as the
  // "GNDSF Athletes" app (/athlete), on the web and inside the main GNDSF app.
  async redirects() {
    return [
      { source: "/documents", destination: "/rules", permanent: true },
      { source: "/documents/:path*", destination: "/rules/:path*", permanent: true },
      { source: "/organizer", destination: "/login", permanent: false },
      { source: "/about", destination: "/terms", permanent: false },
      { source: "/cabinet", destination: "/athlete", permanent: false },
      { source: "/cabinet/card", destination: "/athlete/card", permanent: false },
      { source: "/cabinet/rating", destination: "/athlete/rating", permanent: false },
      { source: "/cabinet/results", destination: "/athlete/competitions", permanent: false },
      { source: "/cabinet/calendar", destination: "/athlete/competitions", permanent: false },
      { source: "/cabinet/:path*", destination: "/athlete/profile", permanent: false },
    ];
  },
  serverExternalPackages: ["@prisma/client", "bcryptjs", "sharp", "pdfkit", "exceljs"],
  // Photos are shrunk in the browser first; this leaves room for a
  // ~1600px JPEG while staying under Vercel's 4.5 MB request limit.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // Always render metadata (title, og:image…) inside <head>, for every
  // visitor. By default Next.js only does this for crawlers it knows by name
  // and streams it later in the page for everyone else — and link-preview
  // fetchers it doesn't know (e.g. Messenger's) then see no title or photo.
  htmlLimitedBots: /.*/,
  outputFileTracingIncludes: {
    "/**/*": ["./prisma/**/*", "./node_modules/.prisma/**/*"],
    // read at runtime via fs (OG image fonts, Apple Wallet pass assets)
    "/athletes/[id]/opengraph-image": ["./src/assets/fonts/**/*", "./public/brand/logo.png"],
    "/api/wallet/apple": ["./src/assets/pass/**/*", "./src/assets/fonts/**/*"],
    "/api/wallet/apple/v1/passes/[type]/[serial]": ["./src/assets/pass/**/*", "./src/assets/fonts/**/*"],
  },
};

export default nextConfig;


