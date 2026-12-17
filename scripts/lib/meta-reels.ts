import { setTimeout as sleep } from "node:timers/promises";

const version = "v27.0";
const graph = `https://graph.facebook.com/${version}`;
const upload = "https://rupload.facebook.com";

export type ReelInput = {
  network: "instagram" | "facebook";
  accountId: string;
  token: string;
  video: Buffer;
  caption: string;
  aiGenerated?: boolean;
  /** Persist the IG container ID or FB video ID before the final write. */
  onSubmitted: (id: string) => void;
};

function id(value: unknown): string {
  // Meta IDs can exceed JS integer precision. Never round or interpolate a path.
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw new Error("Identificador de Meta inválido.");
  }
  return value;
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Respuesta incompleta de Meta.");
  }
  return value as Record<string, unknown>;
}

function instagramReady(result: Record<string, unknown>, published: boolean) {
  const code = result.status_code;
  if (code === (published ? "PUBLISHED" : "FINISHED")) return true;
  if (code === "IN_PROGRESS" || (published && code === "FINISHED"))
    return false;
  throw new Error("No se confirmó el estado del video de Instagram.");
}

function facebookReady(result: Record<string, unknown>, published: boolean) {
  const status = object(result.status);
  const uploading = object(status.uploading_phase);
  const processing = object(status.processing_phase);
  const publishing = object(status.publishing_phase);
  const complete = (phase: unknown) =>
    phase === "completed" || phase === "complete";
  for (const phase of [uploading, processing, publishing]) {
    if (
      phase.error ||
      (Array.isArray(phase.errors) && phase.errors.length) ||
      !(
        complete(phase.status) ||
        phase.status === "in_progress" ||
        phase.status === "not_started"
      )
    ) {
      throw new Error("Facebook no pudo completar el video.");
    }
  }
  if (
    !["uploading", "upload_complete", "processing", "ready"].includes(
      String(status.video_status),
    ) ||
    publishing.publish_status === "error"
  ) {
    throw new Error("Estado del video de Facebook inválido.");
  }
  if (!published) {
    // Facebook can finish processing after the finish request.
    if (
      publishing.status !== "not_started" ||
      publishing.publish_status === "published"
    ) {
      throw new Error("El video de Facebook ya tiene un envío en curso.");
    }
    return complete(uploading.status) && status.video_status !== "uploading";
  }
  return (
    status.video_status === "ready" &&
    complete(uploading.status) &&
    complete(processing.status) &&
    complete(publishing.status) &&
    publishing.publish_status === "published"
  );
}

/** The CLI verifies the target and token. No writes are retried here. */
export async function sendReel(
  input: ReelInput,
  request: typeof fetch = fetch,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<string> {
  const { network, token, video, caption, aiGenerated, onSubmitted } = input;
  const account = id(input.accountId);
  const ig = network === "instagram";
  if (
    (!ig && network !== "facebook") ||
    typeof token !== "string" ||
    !/^[!-~]+$/.test(token) ||
    !Buffer.isBuffer(video) ||
    video.length === 0 ||
    !(video.buffer instanceof ArrayBuffer) ||
    typeof caption !== "string" ||
    (ig && [...caption].length > 2200) ||
    (aiGenerated !== undefined && typeof aiGenerated !== "boolean") ||
    typeof onSubmitted !== "function"
  ) {
    throw new Error(
      "Revisá la red, la autorización, el video y el texto del Reel.",
    );
  }
  const data = new Uint8Array(video.buffer, video.byteOffset, video.byteLength);
  const aiLabel: Record<string, string> = aiGenerated
    ? { is_ai_generated: "true" }
    : {};
  const pageReels = `${graph}/${account}/video_reels`;

  async function call(url: string, body?: URLSearchParams | typeof data) {
    const file = body === data;
    const response = await request(url, {
      method: body ? "POST" : "GET",
      body,
      redirect: "error",
      signal: AbortSignal.timeout(file ? 120_000 : 20_000),
      headers: file
        ? {
            Authorization: `OAuth ${token}`,
            "Content-Type": "application/octet-stream",
            offset: "0",
            file_size: String(data.byteLength),
          }
        : { Authorization: `Bearer ${token}` },
    });
    if (!response.ok || response.redirected)
      throw new Error("Respuesta HTTP inesperada.");
    const result = object(await response.json());
    if (result.error || result.success === false)
      throw new Error("Meta rechazó la solicitud.");
    return result;
  }

  async function check(remoteId: string, published: boolean) {
    const url = `${graph}/${remoteId}?fields=${ig ? "status_code" : "status"}`;
    const interval = ig ? 60_000 : 10_000;
    const duration = 300_000;
    const deadline = Date.now() + duration;
    for (let elapsed = 0; elapsed < duration; elapsed += interval) {
      if (elapsed) await wait(interval);
      if (Date.now() >= deadline) break;
      const status = await call(url);
      if (status.id !== undefined && status.id !== remoteId) break;
      if (
        ig
          ? instagramReady(status, published)
          : facebookReady(status, published)
      )
        return;
    }
    throw new Error("No se confirmó el estado del video a tiempo.");
  }

  let failure =
    "No se pudo iniciar la carga del Reel. Revisá la autorización y el destino.";
  try {
    const start = ig
      ? await call(
          `${graph}/${account}/media`,
          new URLSearchParams({
            media_type: "REELS",
            upload_type: "resumable",
            caption,
            ...aiLabel,
          }),
        )
      : await call(pageReels, new URLSearchParams({ upload_phase: "start" }));
    const remoteId = id(ig ? start.id : start.video_id);
    // Only allow the exact upload host, network path and returned ID.
    const base = upload + (ig ? "/ig-api-upload" : "/video-upload");
    const target = `${base}/${version}/${remoteId}`;
    const unversioned = `${base}/${remoteId}`;
    const endpoint = ig ? start.uri : start.upload_url;
    if (endpoint !== target && endpoint !== unversioned) {
      throw new Error("Destino de carga inválido.");
    }

    failure =
      "No se pudo confirmar la carga y preparación del video. Revisá el archivo y el estado en Meta.";
    const uploaded = await call(endpoint, data);
    if (uploaded.success !== true) throw new Error(failure);
    await check(remoteId, false);

    failure = "No se pudo registrar el envío. No se solicitó la publicación.";
    onSubmitted(remoteId);
    failure =
      "No se pudo confirmar la publicación. Verificá el Reel en Meta antes de volver a enviarlo.";
    const result = ig
      ? await call(
          `${graph}/${account}/media_publish`,
          new URLSearchParams({ creation_id: remoteId }),
        )
      : await call(
          pageReels,
          new URLSearchParams({
            upload_phase: "finish",
            video_state: "PUBLISHED",
            video_id: remoteId,
            description: caption,
            ...aiLabel,
          }),
        );
    if (!ig && result.success !== true) throw new Error(failure);
    const reelId = ig ? id(result.id) : remoteId;
    await check(remoteId, true);
    return reelId;
  } catch {
    // Do not leak remote response bodies, tokens, captions or nested error messages.
    throw new Error(failure);
  }
}
