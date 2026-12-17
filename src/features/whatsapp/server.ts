import "server-only";
import { unstable_rethrow } from "next/navigation";
import { createSupabaseClient } from "@/lib/supabase/server";
import { readAuthUser } from "@/features/auth/viewer";
import { invitationAccess, parseCodes, type Access } from "./invitations";

export async function getInvitationAccess(): Promise<Access> {
  try {
    const client = await createSupabaseClient();
    if (client) return invitationAccess(await readAuthUser(client));
  } catch (error) {
    unstable_rethrow(error);
    // Don't expose session errors or confuse an outage with a signed-out user.
  }
  return { state: "unavailable" };
}

export function groupCodes() {
  return parseCodes(process.env.WHATSAPP_GROUP_CODES);
}
