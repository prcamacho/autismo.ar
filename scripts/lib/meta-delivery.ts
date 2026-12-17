import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { destinations, verifyAccount, type Network } from "./meta-accounts";
import { sendReel } from "./meta-reels";

export type Grant = { network: Network; token: string };
type Publication = {
  video: Buffer;
  caption: string;
  aiGenerated: boolean;
  directory: string;
};
type Outcome = {
  network: Network;
  state: "published" | "pending" | "failed" | "already-published";
  id?: string;
};

// Exclusive, durable marker BEFORE the irreversible API call. An interruption
// or ambiguous response must not trigger a second publication.
function record(path: string, id: string) {
  if (!/^[1-9]\d+$/.test(id))
    throw Error("El identificador de Meta es inválido.");
  const file = openSync(path, "wx", 0o600);
  try {
    writeFileSync(file, id, "utf8");
    fsyncSync(file);
  } finally {
    closeSync(file);
  }
}

export function fingerprint(video: Buffer) {
  return createHash("sha256").update(video).digest("hex");
}

export async function deliver(
  grants: Grant[],
  item: Publication,
  services = { verify: verifyAccount, send: sendReel },
): Promise<Outcome[]> {
  const { video, caption, aiGenerated, directory } = item;
  if (
    !grants.length ||
    new Set(grants.map((g) => g.network)).size !== grants.length ||
    !video.length ||
    !caption.trim() ||
    [...caption].length > 2200 ||
    typeof aiGenerated !== "boolean"
  )
    throw Error("Revisá los destinos, el MP4 y la descripción.");
  const digest = fingerprint(video);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const results: Outcome[] = [];
  const queue: Grant[] = [];
  for (const grant of grants) {
    const network = grant.network;
    const prefix = join(directory, digest + "-" + network);
    if (existsSync(prefix + ".published")) {
      const id = readFileSync(prefix + ".published", "utf8");
      if (!/^[1-9]\d+$/.test(id))
        throw Error("Historial incompleto. Comprobá la publicación en Meta.");
      results.push({ network, state: "already-published", id });
    } else if (existsSync(prefix + ".pending")) {
      results.push({ network, state: "pending" });
    } else {
      queue.push(grant);
    }
  }
  // Validate every requested destination before any upload.
  for (const { network, token } of queue) await services.verify(network, token);
  for (const { network, token } of queue) {
    const prefix = join(directory, digest + "-" + network);
    const lock = prefix + ".lock";
    let locked = false;
    try {
      record(lock, String(process.pid));
      locked = true;
      if (
        existsSync(prefix + ".pending") ||
        existsSync(prefix + ".published")
      ) {
        results.push({ network, state: "pending" });
        continue;
      }
      const id = await services.send({
        network,
        token,
        accountId: destinations[network].id,
        video,
        caption,
        aiGenerated,
        onSubmitted: (remoteId) => record(prefix + ".pending", remoteId),
      });
      record(prefix + ".published", id);
      results.push({ network, state: "published", id });
    } catch {
      results.push({
        network,
        state:
          !locked || existsSync(prefix + ".pending") ? "pending" : "failed",
      });
    } finally {
      if (locked) unlinkSync(lock);
    }
  }
  return results;
}
