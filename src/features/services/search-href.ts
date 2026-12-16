import type { Place } from "../locations/model";

export type SearchDestination =
  "/directorio" | "/busquedas" | "/busquedas/nueva";
export type SearchSelection = {
  service: string;
  province: string;
  place: Place | null;
};
export type SearchQuery = {
  tipo?: "request" | "offer";
  categoria?: string;
  edad?: string;
};

// Links carry selected IDs, never free text or the page of an earlier search.
export function searchHref(
  pathname: SearchDestination,
  { service, province, place }: SearchSelection,
  query: SearchQuery = {},
) {
  const params = new URLSearchParams();
  if (pathname !== "/directorio" && query.tipo) params.set("tipo", query.tipo);
  if (service) params.set("service", service);
  if (province) params.set("province", province);
  if (province && place?.province === province) params.set("place", place.id);
  if (pathname === "/directorio") {
    if (query.categoria) params.set("categoria", query.categoria);
    if (query.edad) params.set("edad", query.edad);
  }
  return params.size ? `${pathname}?${params}` : pathname;
}

export function selectedSearch(
  current: string,
  {
    service,
    province,
    place,
    changed,
  }: SearchSelection & { changed: Record<string, string> },
) {
  const params = new URLSearchParams(current);
  for (const [key, value] of Object.entries({
    service,
    province,
    place: province && place?.province === province ? place.id : "",
    ...changed,
  })) {
    if ((params.get(key) ?? "") !== value) params.delete("pagina");
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return params.toString();
}

export function offerStepHref(
  path: "/busquedas/perfil" | "/busquedas/nueva",
  params: Record<string, string | string[] | undefined>,
) {
  const query = new URLSearchParams();
  if (path === "/busquedas/nueva") query.set("tipo", "offer");
  for (const key of ["service", "province", "place", "solicitud"]) {
    const value = params[key];
    if (typeof value === "string" && /^[a-z0-9:_-]{1,80}$/i.test(value))
      query.set(key, value);
  }
  return query.size ? `${path}?${query}` : path;
}
