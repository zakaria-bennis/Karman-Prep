// robots.txt: public pages are indexable; portals, admin, auth and API routes are not.

import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/marketing/public-pages";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        "/auth/",
        "/billing",
        "/dashboard",
        "/learn",
        "/onboarding",
        // the school portal, and not the public /schools page
        "/school$",
        "/school/",
        // the tutor portal, and not a public page whose name starts the same way
        "/tutor$",
        "/tutor/",
      ],
    },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
