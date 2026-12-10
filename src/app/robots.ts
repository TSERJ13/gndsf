import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/portal", "/cabinet", "/athlete", "/share", "/api/", "/login"] },
    ],
    sitemap: "https://www.gndsf.ge/sitemap.xml",
  };
}
