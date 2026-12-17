import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { longLivedPageToken } from "./meta-long-lived";

// Local operator tool only. Never mount this endpoint in Next.js.
export async function localMetaLink(
  save: (pageToken: string) => boolean,
  mode: "page" | "extendedUser" = "page",
  request: typeof fetch = fetch,
) {
  const extended = mode === "extendedUser";
  const field = extended ? "user" : "page";
  const theme = readFileSync(
    join(process.cwd(), "src/styles/theme.css"),
    "utf8",
  );
  const path = "/conectar/" + randomBytes(24).toString("hex");
  const nonce = randomBytes(24).toString("hex");
  let used = false;
  let host = "";
  const form = `<h1>${extended ? "Conectar las redes con acceso de larga duración" : "Conectar las dos redes"}</h1>
    <p>Se comprobarán la página Autismo.ar y el perfil @_autismo.ar con Meta. Windows guardará cifrado solo el acceso de la página. No se publicará nada.</p>
    <form method="post" action="${path}" autocomplete="off">
      <label for="${field}">${extended ? "Token de usuario de larga duración" : "Token de la página de Facebook"} (obligatorio)</label>
      <p id="hint">${extended ? "Pegá el token de usuario que extendiste en Meta para la app de autismo.ar. Se usará una sola vez para obtener y validar el acceso de la página. Nunca pegues la contraseña ni la clave secreta de la app." : "Pegá el token de página emitido por Meta. Nunca ingreses tu contraseña personal."}</p>
      <input id="${field}" name="${field}" type="password" autocomplete="one-time-code" required minlength="20" maxlength="4096" aria-describedby="hint" spellcheck="false">
      <p class="error">Falta el token completo.</p>
      <button type="submit">Verificar y guardar en esta PC</button>
    </form>`;
  function screen(body: string) {
    return `<!doctype html><html lang="es-AR"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex,nofollow">
    <title>Autismo.ar · Conexión local con Meta</title>
    <style nonce="${nonce}">${theme}
    body{margin:0;background:var(--surface-soft);color:var(--ink);font:1rem/1.55 system-ui,sans-serif}
    main{margin:5vh auto;max-width:32rem;padding:clamp(1rem,5vw,2rem);background:var(--surface);border:1px solid var(--line);border-radius:1rem}
    h1{font-size:1.6rem;line-height:1.2}strong{color:var(--blue)}
    label{font-weight:650}#hint{margin:.35rem 0;color:var(--muted)}
    input,button{font:inherit;min-height:48px;padding:.6rem;border:1px solid var(--input-line);border-radius:.5rem;width:100%;box-sizing:border-box}
    button{margin-block-start:1rem;background:var(--action);color:var(--on-action);font-weight:650;cursor:pointer}
    button:hover{background:var(--action-hover)}:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
    .error{display:none;color:var(--error-ink)}input:user-invalid+.error{display:block}
    </style></head><body><main><strong>autismo.ar · Solo en esta PC</strong>${body}</main></body></html>`;
  }
  const server = createServer(
    { requestTimeout: 10000, headersTimeout: 5000 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Referrer-Policy", "same-origin");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Security-Policy",
        `default-src 'none'; style-src 'nonce-${nonce}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
      );
      if (used || req.headers.host !== host || req.url !== path) {
        res.writeHead(404).end();
        return;
      }
      if (req.method === "GET") {
        res.end(screen(form));
        return;
      }
      const length = Number(req.headers["content-length"]);
      if (
        req.method !== "POST" ||
        req.headers.origin !== "http://" + host ||
        !/^application\/x-www-form-urlencoded(?:;\s*charset=utf-8)?$/i.test(
          req.headers["content-type"] ?? "",
        ) ||
        !(length > 0 && length <= 12300) ||
        req.headers["transfer-encoding"]
      ) {
        res.writeHead(403).end();
        return;
      }
      used = true;
      clearTimeout(expiry);
      if (extended) res.setTimeout(160000);
      let success = false;
      let exchangeFailed = extended;
      try {
        let body = "";
        for await (const chunk of req) body += chunk;
        const params = new URLSearchParams(body);
        const token = params.get(field);
        if (
          params.size === 1 &&
          token &&
          /^[A-Za-z0-9_.~+/=-]{20,4096}$/.test(token)
        ) {
          const pageToken = extended
            ? await longLivedPageToken(token, request)
            : token;
          if (pageToken) {
            exchangeFailed = false;
            success = save(pageToken);
          }
        }
      } catch {
        /* Never echo input or diagnostics. */
      }
      res.setHeader("Connection", "close");
      res
        .writeHead(success ? 200 : 400)
        .end(
          screen(
            success
              ? "<h1>Acceso cifrado guardado</h1><p>Meta confirmó ambas cuentas. No se publicó contenido.</p>"
              : exchangeFailed
                ? "<h1>No se pudo validar el acceso de larga duración</h1><p>Comprobá que extendiste el token de usuario de la app de autismo.ar y que tenés acceso a la página y un rol en la app. Revisá la conexión e iniciá un nuevo intento desde el proyecto. No se guardó nada.</p>"
                : "<h1>No se pudo conectar</h1><p>Revisá la autorización de la página y la conexión. Iniciá un nuevo intento desde el proyecto.</p>",
          ),
        );
      server.close();
    },
  );
  server.setTimeout(15000);
  const expiry = setTimeout(
    () => {
      used = true;
      server.close();
      server.closeAllConnections();
    },
    extended ? 900000 : 180000,
  );
  server.on("close", () => clearTimeout(expiry));
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Falta el puerto local.");
  host = "127.0.0.1:" + address.port;
  return { url: "http://" + host + path, server };
}
