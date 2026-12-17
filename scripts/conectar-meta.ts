import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { localMetaLink } from "./lib/meta-link";

async function main() {
  if (process.platform !== "win32" || !process.env.SystemRoot)
    throw Error("Se necesita Windows.");
  const extended = process.argv[2] === "--larga-duracion";
  if (process.argv.length !== (extended ? 3 : 2)) throw Error("Modo inválido.");
  const powershell = join(
    process.env.SystemRoot,
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  let saved = false;
  const { url, server } = await localMetaLink(
    (token) => {
      const child = spawnSync(
        powershell,
        [
          "-NoProfile",
          "-NonInteractive",
          "-File",
          join(process.cwd(), "scripts/redes.ps1"),
          "-Accion",
          "conectar",
          "-EntradaLocal",
        ],
        {
          // Use Windows PowerShell's built-in DPAPI module even when launched
          // from PowerShell 7, which supplies an incompatible module path.
          env: {
            ...process.env,
            PSModulePath: join(dirname(powershell), "Modules"),
          },
          input: token + "\n",
          windowsHide: true,
          timeout: 85000,
          stdio: ["pipe", "ignore", "pipe"],
          encoding: "utf8",
        },
      );
      saved = !child.error && child.status === 0;
      if (!saved) {
        const reason = child.stderr ?? "";
        const api = reason.match(
          /(instagram|facebook)\. HTTP (\d{3}), .*?Meta (\d{1,6})\./,
        );
        const stage = api
          ? "Meta " + api[1] + " HTTP " + api[2] + " / " + api[3]
          : /la cuota/.test(reason)
            ? "Cuota de Instagram"
            : /perfil oficial/.test(reason)
              ? "Identidad del perfil"
              : /permiso para publicar/.test(reason)
                ? "Permiso de Facebook"
                : /cuenta oficial/.test(reason)
                  ? "Vínculo de cuentas"
                  : /conexi.n con Meta/.test(reason)
                    ? "Conexión HTTPS"
                    : /Operacion incompleta/.test(reason)
                      ? "Verificación de la API"
                      : "Conexión de Windows";
        console.error("No se completó el paso", stage);
      }
      return saved;
    },
    extended ? "extendedUser" : "page",
  );
  console.log(
    extended
      ? "Conexión local de un solo uso, válida durante quince minutos."
      : "Conexión local de un solo uso, válida durante tres minutos.",
    url,
  );
  server.on("close", () => {
    console.log(
      saved
        ? "Acceso verificado y cifrado."
        : "Conexión local finalizada sin guardar.",
    );
    if (!saved) process.exitCode = 1;
  });
}
main().catch(() => {
  console.error("No se pudo iniciar la conexión local de Windows.");
  process.exitCode = 1;
});
