import { whatsappHref } from "../whatsapp/href";

// Only navigation state belongs in the sign-in URL. Never carry free text, codes or redirects.
const paths = new Set([
  "/busquedas",
  "/busquedas/nueva",
  "/busquedas/perfil",
  "/busquedas/mis-publicaciones",
  "/busquedas/reportes",
  "/busquedas/moderar",
  "/mensajes",
  "/catalogo/solicitar",
  "/catalogo/solicitudes",
  "/catalogo/moderar",
  "/aportar",
  "/directorio",
  "/comunidad/revisar",
  "/comunidad/revisar/articulos",
  "/articulos",
  "/articulos/nuevo",
  "/cuenta/articulos",
  "/cuenta/perfil-autor",
]);
const detail =
  /^\/(?:busquedas|profesionales|mensajes|articulos|cuenta\/articulos|comunidad\/aportes|comunidad\/revisar\/articulos)\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const filters = [
  "tipo",
  "service",
  "province",
  "place",
  "modality",
  "availability",
  "pagina",
  "solicitud",
  "categoria",
  "edad",
  "provincia",
  "ficha",
  "version",
];

export function returnPath(value: unknown): string {
  if (typeof value !== "string" || value.length > 2048) return "/cuenta";
  const [path, query] = value.split("?", 2);
  if (path === "/whatsapp") {
    const provinces = new URLSearchParams(query?.split("#", 1)[0]).getAll(
      "province",
    );
    return whatsappHref(provinces.length === 1 ? provinces[0] : undefined);
  }
  if (
    !paths.has(path) &&
    !detail.test(path) &&
    !(
      path.startsWith("/busquedas/") &&
      path.endsWith("/editar") &&
      detail.test(path.slice(0, -7))
    ) &&
    !/^\/directorio\/[a-z0-9-]+$/.test(path)
  )
    return "/cuenta";
  const params = new URLSearchParams(query);
  const safe = new URLSearchParams();
  for (const key of filters) {
    const item = params.get(key);
    if (item && /^[\p{L}0-9:_-]{1,80}$/u.test(item)) safe.set(key, item);
  }
  return safe.size ? `${path}?${safe}` : path;
}
