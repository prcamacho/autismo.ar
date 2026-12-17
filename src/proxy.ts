import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const settings = getSupabaseConfig();
  if (!settings) return response;
  const supabase = createServerClient<Database>(settings.url, settings.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });
  await supabase.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/aportar",
    "/cuenta/:path*",
    "/comunidad/:path*",
    "/auth/:path*",
    "/directorio/:path*",
    "/articulos/:path*",
    "/busquedas/:path*",
    "/profesionales/:path*",
    "/mensajes/:path*",
    "/whatsapp",
    "/api/whatsapp/:path*",
    "/api/exchanges/:path*",
  ],
};
