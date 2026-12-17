import { siteUrl } from "@/lib/site-url";
import { PROVINCES } from "@/lib/geography";
import { getInvitationAccess, groupCodes } from "@/features/whatsapp/server";
import {
  createInvitationLimit,
  invitationDestination,
} from "@/features/whatsapp/invitations";

const allow = createInvitationLimit();
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(siteUrl("/")).origin)
    return new Response("Origen inválido.", { status: 403, headers });

  if (
    request.headers.get("content-type")?.split(";")[0] !==
      "application/x-www-form-urlencoded" ||
    Number(request.headers.get("content-length")) > 512
  )
    return new Response("Solicitud inválida.", { status: 400, headers });

  const values = new URLSearchParams(await request.text()).getAll("province");
  const province = PROVINCES.find(({ id }) => id === values[0]);
  if (values.length !== 1 || !province)
    return new Response("Provincia inválida.", { status: 400, headers });

  const access = await getInvitationAccess();
  const location = invitationDestination(
    province.id,
    access,
    access.state === "verified" ? groupCodes() : new Map(),
    allow,
  );
  // A 303 prevents forwarding the POST body to the external site.
  return new Response(null, {
    status: 303,
    headers: { ...headers, Location: location },
  });
}
