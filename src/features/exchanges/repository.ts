import "server-only";
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getViewer } from "@/features/auth/session";
import type { Database } from "@/lib/supabase/database.types";
import type { QueryResult } from "@/lib/result";
import type {
  ConversationSummary,
  ExchangeReport,
  ListingRow,
  ListingView,
  MessageRow,
  ProfileRow,
  ProfileView,
} from "./db-contract";
import { EXCHANGE_LIMITS } from "./model";
import {
  exchangeClient,
  getExchangeStatus,
  notificationEmailsAvailable,
  recordExchangeFailure,
} from "./server";
import { uuidSchema } from "./validation";

type Account = Database["public"]["Tables"]["exchange_accounts"]["Row"];
type Client = SupabaseClient<Database>;
type Response<T> = { data: T | null; error: { code?: string } | null };
const windowFor = (page = 1): [number, number] => {
  const safe = Number.isInteger(page) && page > 0 && page <= 10000 ? page : 1;
  const start = (safe - 1) * EXCHANGE_LIMITS.pageSize;
  return [start, start + EXCHANGE_LIMITS.pageSize];
};

async function read<T>(
  operation: string,
  empty: T,
  query: (client: Client) => PromiseLike<Response<T>>,
): Promise<QueryResult<T>> {
  const status = getExchangeStatus();
  if (status !== "ready") return { status, data: empty };
  try {
    const client = await exchangeClient();
    if (!client) return { status: "unavailable", data: empty };
    const result = await query(client);
    if (result.error) {
      recordExchangeFailure(operation, result.error.code);
      return { status: "unavailable", data: empty };
    }
    return { status: "ready", data: result.data ?? empty };
  } catch (error) {
    unstable_rethrow(error);
    recordExchangeFailure(operation);
    return { status: "unavailable", data: empty };
  }
}

export const getExchangeContext = cache(async () => {
  const status = getExchangeStatus();
  const empty = {
    status,
    viewer: null,
    account: null,
    deletionPending: false,
    photosAvailable: false,
    notificationsAvailable: false,
  };
  if (status !== "ready") return empty;
  try {
    const client = await exchangeClient();
    if (!client) return { ...empty, status: "unavailable" as const };
    const viewer = await getViewer();
    let account: Account | null = null;
    let deletionPending = false;
    if (viewer) {
      const [result, deletion] = await Promise.all([
        client
          .from("exchange_accounts")
          .select("user_id,adult_confirmed_at,notifications")
          .eq("user_id", viewer.id)
          .maybeSingle(),
        client
          .from("exchange_deletion_requests")
          .select("user_id")
          .eq("user_id", viewer.id)
          .maybeSingle(),
      ]);
      if (result.error || deletion.error)
        return { ...empty, viewer, status: "unavailable" as const };
      deletionPending = Boolean(deletion.data);
      account = deletionPending ? null : result.data;
    }
    return {
      status,
      viewer,
      account,
      deletionPending,
      photosAvailable: Boolean(process.env.EXCHANGES_SUPABASE_SECRET_KEY),
      notificationsAvailable: notificationEmailsAvailable(),
    };
  } catch (error) {
    unstable_rethrow(error);
    recordExchangeFailure("context");
    return { ...empty, status: "unavailable" as const };
  }
});

export async function getOwnProfile() {
  const { viewer, status } = await getExchangeContext();
  if (!viewer) return { data: null, status };
  return read<ProfileRow | null>("own_profile", null, (client) =>
    client
      .from("exchange_profiles")
      .select("*")
      .eq("user_id", viewer.id)
      .maybeSingle(),
  );
}
export async function getProfile(
  id: string,
): Promise<QueryResult<ProfileView | null>> {
  if (!uuidSchema.safeParse(id).success) return { data: null, status: "ready" };
  const result = await read<ProfileView[]>("profile", [], (client) =>
    client.rpc("exchange_profile", { p_id: id }),
  );
  return { ...result, data: result.data[0] ?? null };
}
export type ListingFilters = {
  kind?: string;
  service?: string;
  province?: string;
  place?: string;
  modality?: string;
  availability?: string;
  page?: number;
};
export async function searchListings(filters: ListingFilters = {}) {
  return read<ListingView[]>("search", [], (client) =>
    client.rpc("exchange_search", {
      p_kind: filters.kind === "request" ? "request" : "offer",
      p_service: filters.service?.slice(0, 60) ?? "",
      p_province: filters.province?.slice(0, 60) ?? "",
      p_place: filters.place?.slice(0, 80) ?? "",
      p_modality: filters.modality?.slice(0, 30) ?? "",
      p_availability: filters.availability?.slice(0, 30) ?? "",
      p_page:
        Math.floor(windowFor(filters.page)[0] / EXCHANGE_LIMITS.pageSize) + 1,
    }),
  );
}
export async function getListing(
  id: string,
): Promise<QueryResult<ListingView | null>> {
  if (!uuidSchema.safeParse(id).success) return { data: null, status: "ready" };
  const result = await read<ListingView[]>("listing", [], (client) =>
    client.rpc("exchange_listing", { p_id: id }),
  );
  return { ...result, data: result.data[0] ?? null };
}
export async function getOwnListings(page = 1) {
  const { viewer, status } = await getExchangeContext();
  if (!viewer) return { data: [] as ListingRow[], status };
  return read<ListingRow[]>("own_listings", [], (client) =>
    client
      .from("exchange_listings")
      .select("*")
      .eq("user_id", viewer.id)
      .order("updated_at", { ascending: false })
      .order("id")
      .range(...windowFor(page)),
  );
}
export async function getConversations(page = 1, id?: string) {
  const { account, status } = await getExchangeContext();
  if (!account) return { data: [] as ConversationSummary[], status };
  return read<ConversationSummary[]>("conversations", [], (client) =>
    client.rpc("exchange_inbox", { p_page: page, p_conversation: id }),
  );
}
export async function getConversation(
  id: string,
  page = 1,
): Promise<
  QueryResult<{
    conversation: ConversationSummary;
    messages: MessageRow[];
  } | null>
> {
  if (!uuidSchema.safeParse(id).success) return { data: null, status: "ready" };
  const result = await getConversations(1, id);
  const conversation = result.data[0];
  if (!conversation) return { status: result.status, data: null };
  const messages = await read<MessageRow[]>("messages", [], (client) =>
    client
      .from("exchange_messages")
      .select("*")
      .eq("conversation_id", id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(...windowFor(page)),
  );
  if (messages.status !== "ready")
    return { data: null, status: messages.status };
  return {
    status: "ready",
    data: {
      conversation,
      messages: messages.data,
    },
  };
}
export async function getModerationQueue(
  page = 1,
): Promise<QueryResult<{ profiles: ProfileRow[]; listings: ListingRow[] }>> {
  const { viewer, status } = await getExchangeContext();
  if (!viewer?.moderator)
    return { status, data: { profiles: [], listings: [] } };
  const [profiles, listings] = await Promise.all([
    read<ProfileRow[]>("review_profiles", [], (client) =>
      client
        .from("exchange_profiles")
        .select("*")
        .eq("status", "pending")
        .order("updated_at")
        .order("id")
        .range(...windowFor(page)),
    ),
    read<ListingRow[]>("review_listings", [], (client) =>
      client
        .from("exchange_listings")
        .select("*")
        .eq("status", "pending")
        .order("updated_at")
        .order("id")
        .range(...windowFor(page)),
    ),
  ]);
  return {
    status:
      profiles.status === "ready" && listings.status === "ready"
        ? "ready"
        : "unavailable",
    data: { profiles: profiles.data, listings: listings.data },
  };
}
export async function getExchangeReports(page = 1, reporterId?: string) {
  return read<ExchangeReport[]>("reports", [], (client) => {
    let query = client.from("exchange_reports").select("*");
    if (reporterId) query = query.eq("reporter_id", reporterId);
    return query
      .order("created_at", { ascending: false })
      .order("id")
      .range(...windowFor(page));
  });
}
