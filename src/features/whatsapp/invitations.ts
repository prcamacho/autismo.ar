import type { User } from "@supabase/supabase-js";
import { PROVINCES, type ProvinceId } from "../../lib/geography";
import { whatsappHref } from "./href";

export type Access =
  | { state: "guest" | "unverified" | "unavailable" }
  | { state: "verified"; userId: string };

export function invitationAccess(
  user: Pick<
    User,
    "id" | "is_anonymous" | "email" | "email_confirmed_at"
  > | null,
): Access {
  if (!user) return { state: "guest" };
  if (user.is_anonymous || !user.email || !user.email_confirmed_at)
    return { state: "unverified" };
  return { state: "verified", userId: user.id };
}

// Only accept invite codes, never arbitrary URLs. Ambiguous mappings fail closed.
export function parseCodes(raw?: string) {
  const codes = new Map<ProvinceId, string>();
  if (!raw) return codes;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return codes;
    const entries = Object.entries(parsed);
    for (const { id } of PROVINCES) {
      const code: unknown = (parsed as Record<string, unknown>)[id];
      if (
        typeof code === "string" &&
        /^[A-Za-z0-9]{22}$/.test(code) &&
        entries.filter(([, value]) => value === code).length === 1
      )
        codes.set(id, code);
    }
  } catch {
    // JSON errors can include part of the secret. Never log them.
  }
  return codes;
}

export function signInHref(id: ProvinceId) {
  return "/cuenta?volver=" + encodeURIComponent(whatsappHref(id));
}

export const invitationWindowMinutes = 10;

// One Railway replica. Keep only counts, never provinces, email or links.
export function createInvitationLimit() {
  const counts = new Map<string, { count: number; until: number }>();
  return (userId: string, now = Date.now()) => {
    // Fixed windows expire in insertion order.
    for (const [key, window] of counts) {
      if (window.until > now) break;
      counts.delete(key);
    }
    const current = counts.get(userId);
    if (!current) {
      counts.set(userId, {
        count: 1,
        until: now + invitationWindowMinutes * 60_000,
      });
      return true;
    }
    if (current.count >= 5) return false;
    current.count++;
    return true;
  };
}

export function invitationDestination(
  id: ProvinceId,
  access: Access,
  codes: Map<ProvinceId, string>,
  allow: (userId: string) => boolean,
) {
  if (access.state === "guest") return signInHref(id);
  const back = (reason: string) =>
    `/whatsapp?province=${id}&aviso=${reason}#${id}`;
  if (access.state !== "verified") return back("cuenta");
  const code = codes.get(id);
  if (!code) return back("enlace");
  if (!allow(access.userId)) return back("limite");
  return `https://chat.whatsapp.com/${code}?s=cl&p=i&iam=2`;
}
