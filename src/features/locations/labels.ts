import type { Place } from "./model";

/** Display labels only. Keep the official name and ID for saved data. */
export function placeDisplayName(place: Place) {
  if (place.distinction === "census") return `${place.name} (localidad censal)`;
  if (place.distinction === "entity") return `${place.name} (entidad)`;
  return place.name;
}

export function placeOptionLabel(place: Place) {
  return place.kind === "neighborhood"
    ? place.name
    : `${placeDisplayName(place)} · ${place.department}`;
}

export const namesakeHint =
  "¿Cuál elijo? Para buscar en la ciudad, elegí «localidad censal». «Entidad» es una parte de esa localidad. Si tenés dudas, buscá solo por provincia.";
