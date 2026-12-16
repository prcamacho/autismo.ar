import type { ListingStatus } from "./db-contract";
import { uuidSchema } from "./validation";

// Only reviewed listings can change visibility. Removal is available separately
// at every stage, including while a decision is pending.
export function listingActions(status: ListingStatus) {
  if (status === "published") return ["renew", "paused", "closed"] as const;
  if (status === "paused") return ["renew", "closed"] as const;
  return [];
}

export const LISTING_REMOVAL_COOKIE = "aviso-eliminado";

// A copied link or a previous operation must not confirm a different removal.
export function matchesRemovalReceipt(
  receipt: string | string[] | undefined,
  cookie: string | undefined,
) {
  return receipt === cookie && uuidSchema.safeParse(receipt).success;
}
