import "server-only";
import { z } from "zod";
import { getArticle } from "./repository";
import { articleHasExpired } from "./content";
import { currentDateInArgentina } from "@/lib/format";

export const mediaTypes = {
  "reel.mp4": "video/mp4",
  "subtitulos.vtt": "text/vtt; charset=utf-8",
  "portada.jpg": "image/jpeg",
} as const;
function connection() {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const production =
    site === "https://autismo.ar" &&
    process.env.RAILWAY_ENVIRONMENT_NAME === "production";
  const host = production
    ? "godvlfhhnyzgoklbnwqs.supabase.co"
    : "hmpqojhurrtujbcakzkv.supabase.co";
  const origin = "https://" + host;
  const local =
    site === "http://127.0.0.1:3011" && !process.env.RAILWAY_ENVIRONMENT_NAME;
  const deployed =
    site === "https://test.autismo.ar" &&
    process.env.RAILWAY_ENVIRONMENT_NAME === "test";
  const key = process.env.EXCHANGES_SUPABASE_SECRET_KEY;
  if (
    !(local || deployed || production) ||
    !key ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== origin ||
    process.env.ARTICLES_EXPECTED_SUPABASE_HOST !== host ||
    process.env.EXCHANGES_EXPECTED_SUPABASE_HOST !== host
  )
    return;
  const headers = new Headers({ apikey: key });
  if (!key.startsWith("sb_secret_"))
    headers.set("authorization", "Bearer " + key);
  return {
    headers,
    origin,
    table: production ? "news_publications" : "news_test_publications",
    bucket: production ? "noticias" : "noticias-test",
  };
}
export async function mediaForArticle(id: string) {
  const config = connection();
  if (!config || !z.uuid().safeParse(id).success) return;
  const { headers, origin, table } = config;
  const { data } = await getArticle(id);
  if (!data?.visible || data.version !== 1) return;
  try {
    const response = await fetch(
      origin +
        "/rest/v1/" +
        table +
        "?select=key&article_id=eq." +
        id +
        "&version=eq.1&limit=1",
      {
        headers,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(6500),
      },
    );
    if (!response.ok) throw new Error();
    const [record] = await response.json();
    if (record && /^[0-9a-f]{64}$/.test(record.key))
      return {
        key: record.key as string,
        active: !articleHasExpired(
          data.data.expiresOn,
          currentDateInArgentina(),
        ),
      };
  } catch {
    console.error("news.lookup.unavailable");
    return null;
  }
}
export async function newsFile(
  id: string,
  file: keyof typeof mediaTypes,
  range: string | null,
) {
  const media = await mediaForArticle(id);
  const config = connection();
  if (!media?.active || !config) return;
  const { headers, origin, bucket } = config;
  if (range) headers.set("Range", range);
  return fetch(
    origin +
      "/storage/v1/object/authenticated/" +
      bucket +
      "/" +
      media.key +
      "/" +
      file,
    {
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(60000),
    },
  );
}
