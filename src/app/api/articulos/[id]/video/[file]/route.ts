import { mediaTypes, newsFile } from "@/features/articles/news-media";
import { unstable_rethrow } from "next/navigation";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await params;
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  });
  const error = (status: number) => new Response(null, { status, headers });
  if (!Object.hasOwn(mediaTypes, file)) return error(404);
  const range = request.headers.get("range");
  if (range && !/^bytes=(?:\d{1,10}-\d{0,10}|-\d{1,10})$/.test(range))
    return error(416);
  const name = file as keyof typeof mediaTypes;
  try {
    const media = await newsFile(id, name, range);
    if (!media) return error(404);
    if (![200, 206].includes(media.status))
      return error(media.status === 416 ? 416 : 404);
    headers.set("Content-Type", mediaTypes[name]);
    for (const header of ["content-range", "accept-ranges", "content-length"]) {
      const value = media.headers.get(header);
      if (value) headers.set(header, value);
    }
    return new Response(media.body, { status: media.status, headers });
  } catch (e) {
    unstable_rethrow(e);
    console.error("news.media.unavailable");
    return error(503);
  }
}
