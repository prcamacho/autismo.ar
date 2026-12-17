import { destinations } from "./meta-accounts";

const appId = "1694395675567688";
const pageId = destinations.facebook.id;
const tokenFormat = /^[A-Za-z0-9_.~+/=-]{20,4096}$/;

// A developer's extended user token authorizes these three reads only.
// No Graph error or URL from debug_token may leave this function.
export async function longLivedPageToken(
  userToken: string,
  request: typeof fetch = fetch,
): Promise<string | undefined> {
  if (!tokenFormat.test(userToken)) return;
  async function read(resource: string) {
    const response = await request(
      "https://graph.facebook.com/v27.0/" + resource,
      {
        method: "GET",
        headers: { Authorization: "Bearer " + userToken },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!response.ok) return;
    const body = await response.json();
    if (!body?.error) return body;
  }
  async function inspect(token: string, type: "USER" | "PAGE") {
    const body = await read(
      "debug_token?input_token=" + encodeURIComponent(token),
    );
    const data = body?.data;
    const now = Date.now() / 1000;
    if (
      data?.error ||
      data?.app_id !== appId ||
      data.type !== type ||
      data.is_valid !== true ||
      !Number.isSafeInteger(data.expires_at) ||
      (data.data_access_expires_at !== undefined &&
        data.data_access_expires_at !== 0 &&
        (!Number.isSafeInteger(data.data_access_expires_at) ||
          data.data_access_expires_at <= now))
    )
      return false;
    if (type === "PAGE")
      return data.profile_id === pageId && data.expires_at === 0;
    // A fresh short-lived user grant expires within hours. Check the original
    // lifetime where available, so an older extended grant can still be used.
    const issued = data.issued_at ?? now;
    return (
      (data.issued_at === undefined || Number.isSafeInteger(issued)) &&
      issued > 0 &&
      issued <= now &&
      data.expires_at > now &&
      data.expires_at - issued > 86400
    );
  }
  try {
    if (!(await inspect(userToken, "USER"))) return;
    const page = await read(pageId + "?fields=id,access_token");
    const token = page?.access_token;
    if (
      page?.id !== pageId ||
      typeof token !== "string" ||
      !tokenFormat.test(token) ||
      token === userToken ||
      !(await inspect(token, "PAGE"))
    )
      return;
    return token;
  } catch {
    return;
  }
}
