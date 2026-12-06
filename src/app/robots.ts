import type { MetadataRoute } from "next";

// The console, sign-in and APIs are private; keep crawlers on the public site.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/auth/", "/dashboard/", "/api/"] } };
}
