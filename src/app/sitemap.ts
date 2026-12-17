import { publicSitemap } from "@/lib/indexing";

export const dynamic = "force-dynamic";

export default function sitemap() {
  return publicSitemap(process.env);
}
