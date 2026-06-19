import type { MetadataRoute } from "next";
import { apiFetchServer } from "@/lib/api/server";

export const dynamic = "force-dynamic";
import type { Property } from "@/lib/models";

// Handles sitemap.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  // Base static routes
  const routes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/properties`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/agents`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/ai-advisor`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  // Dynamic property routes
  try {
    const res = await apiFetchServer<{ success: boolean; data: Property[] }>("/properties?limit=1000");
    if (res.success && res.data) {
      const propertyRoutes = res.data.map((property) => ({
        url: `${baseUrl}/properties/${property.id}`,
        lastModified: new Date(property.updated_at || property.created_at || new Date()),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      }));
      routes.push(...propertyRoutes);
    }
  } catch (error) {
    console.error("Failed to fetch properties for sitemap", error);
  }

  return routes;
}
