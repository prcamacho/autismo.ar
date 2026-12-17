import { crawlerRules } from "@/lib/indexing";

export const dynamic = "force-dynamic";

export default function robots() {
  return crawlerRules(process.env);
}
