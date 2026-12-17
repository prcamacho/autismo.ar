import type { Metadata, MetadataRoute } from "next";
import { isProductionSite, PRODUCTION_ORIGIN } from "./site-url";
import {
  guidePath,
  guideTopics,
  type GuideSlug,
} from "../features/guides/topics";

const publicPages = [
  "/",
  "/orientacion",
  "/proyecto",
  "/comunidad",
  "/directorio",
  "/articulos",
  "/recursos",
  ...(Object.keys(guideTopics) as GuideSlug[]).map(guidePath),
] as const;

type Environment = Record<string, string | undefined>;

// The layout denies indexing unless a page explicitly opts in.
export function publicMetadata(
  path: (typeof publicPages)[number],
  query: Record<string, unknown> = {},
  env: Environment = process.env,
): Metadata {
  if (!isProductionSite(env) || Object.keys(query).length)
    return { robots: { index: false, follow: false } };
  return {
    robots: { index: true, follow: true },
    alternates: { canonical: PRODUCTION_ORIGIN + path },
  };
}

export function crawlerRules(env: Environment): MetadataRoute.Robots {
  if (!isProductionSite(env))
    return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: PRODUCTION_ORIGIN + "/sitemap.xml",
  };
}

export function publicSitemap(env: Environment): MetadataRoute.Sitemap {
  if (!isProductionSite(env)) return [];
  return publicPages.map((path) => ({ url: PRODUCTION_ORIGIN + path }));
}
