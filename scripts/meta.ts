import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { destinations, verifyAccount } from "./lib/meta-accounts";
import { deliver, fingerprint } from "./lib/meta-delivery";
import { readReel } from "./lib/reel-video";

// Called by redes.ps1. The authorizations enter on stdin, never as process
// arguments or a Next.js environment variable.
const input = z.object({
  action: z.enum(["conectar", "estado", "revisar", "publicar"]),
  grants: z
    .array(
      z.object({
        network: z.enum(["instagram", "facebook"]),
        token: z.string(),
      }),
    )
    .max(2),
  path: z.string(),
  captionPath: z.string(),
  ai: z.boolean(),
  publicConsent: z.boolean(),
});
async function main() {
  const data = input.safeParse(
    JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, "")),
  );
  if (!data.success) throw Error("Datos de entrada incompletos.");
  const { action, grants, path, captionPath, ai, publicConsent } = data.data;
  if (action === "conectar" || action === "estado") {
    if (!grants.length) throw Error("Faltan las cuentas para verificar.");
    for (const { network, token } of grants) {
      const account = await verifyAccount(network, token);
      console.log(
        `${network} · ${account.name} · identidad verificada por Meta. No se publicó contenido.`,
      );
    }
    return;
  }
  const video = await readReel(path);
  const caption = readFileSync(captionPath, "utf8")
    .replace(/^\uFEFF/, "")
    .trim();
  if (!caption || [...caption].length > 2200)
    throw Error("La descripción requiere de 1 a 2200 caracteres.");
  const directory = process.env.LOCALAPPDATA;
  if (!directory) throw Error("Falta el directorio de datos de Windows.");
  console.log(
    `MP4 comprobado · SHA-256 ${fingerprint(video)} · etiqueta IA ${ai ? "sí" : "no"}`,
  );
  console.log(
    "Destinos públicos",
    grants
      .map((g) => g.network + " " + destinations[g.network].name)
      .join(", "),
  );
  if (action === "revisar") {
    console.log("Vista previa local. No se inició ninguna carga.");
    console.log(caption.replace(/[\p{Cc}]/gu, (c) => (c === "\n" ? c : " ")));
    return;
  }
  if (!publicConsent)
    throw Error("Falta la confirmación de publicación pública.");
  const results = await deliver(grants, {
    video,
    caption,
    aiGenerated: ai,
    directory: join(directory, "autismo.ar", "reels"),
  });
  for (const result of results) {
    const label = {
      published: "Publicado y verificado",
      "already-published": "Ya publicado. Se omitió el reenvío",
      pending:
        "Envío pendiente de verificar. Comprobá el estado en Meta antes de reintentar",
      failed:
        "No se pudo preparar la publicación. Revisá el archivo, los permisos y el servicio",
    }[result.state];
    console.log(result.network, label, result.id ?? "");
    if (result.state === "failed" || result.state === "pending")
      process.exitCode = 1;
  }
}
main().catch((error) => {
  // Do not print arbitrary bodies, credentials, filesystem paths or stack traces.
  const message = error instanceof Error ? error.message : "";
  console.error(
    /^(Revisá |Falta |Faltan |La credencial |No se pudo verificar |El video |Usá |El audio |Exportá |La descripción |El archivo |Historial incompleto)/.test(
      message,
    )
      ? message
      : "No se completó la operación. Revisá el MP4, el texto, los permisos y el historial de envíos.",
  );
  process.exitCode = 1;
});
