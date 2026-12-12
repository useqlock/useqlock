import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";

/* /api/proof and /api/health are the two machine-readable pages llms.txt and the footer point to, so crawlers may read them;
 * every other /api/ route stays disallowed. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: ["/", "/api/proof", "/api/health"], disallow: ["/api/"] }], sitemap: `${BRAND.url}/sitemap.xml` };
}
