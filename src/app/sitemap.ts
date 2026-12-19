import type { MetadataRoute } from "next";

import { APP_CONFIG } from "@/config/app-config";
import { dashboardPaths } from "@/config/dashboard-paths";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!APP_CONFIG.url) return [];
  return dashboardPaths.map((route) => ({
    url: new URL(route, APP_CONFIG.url).href,
  }));
}
