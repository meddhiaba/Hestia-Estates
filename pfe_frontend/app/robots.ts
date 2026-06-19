import type { MetadataRoute } from "next";

export const dynamic = "force-static";

// Handles robots.
export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard/", 
        "/account/",
        "/api/",
        "/client-portal/"
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
