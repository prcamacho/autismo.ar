// Short labels also work in results and on small screens.
export const guideTopics = {
  "primeros-pasos": "Primeros pasos",
  escuela: "Apoyos en la escuela",
  cud: "Trámite del CUD",
  profesionales: "Turnos y cobertura",
  comunicacion: "Comunicación cotidiana",
} as const;

export type GuideSlug = keyof typeof guideTopics;

export function guidePath(slug: GuideSlug) {
  return `/recursos/${slug}` as const;
}

export function guideForCategory(category: string): GuideSlug | undefined {
  switch (category) {
    case "educacion":
      return "escuela";
    case "derechos":
      return "cud";
    case "centros":
    case "profesionales":
      return "profesionales";
  }
}
