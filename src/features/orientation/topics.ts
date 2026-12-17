export const orientationTopics = [
  {
    id: "atencion",
    title: "Busco un profesional o centro",
    action: "Buscar profesionales",
    description:
      "Contactos, edades atendidas y cobertura informada, con sus fuentes y fechas.",
    category: "profesionales",
    related: "centros",
    icon: "health",
  },
  {
    id: "escuela",
    title: "Necesito apoyos para la escuela",
    action: "Buscar apoyos escolares",
    description:
      "Recursos de educación y acompañamiento para distintas trayectorias.",
    category: "educacion",
    icon: "school",
  },
  {
    id: "tramites",
    title: "Quiero orientarme con un trámite",
    action: "Buscar organismos",
    description:
      "Organismos y recursos de derechos. Revisá siempre la jurisdicción y la fuente del requisito.",
    category: "derechos",
    icon: "document",
  },
  {
    id: "traslados",
    title: "Necesito resolver un traslado",
    action: "Buscar transporte",
    description:
      "Servicios de transporte y recursos para viajar, junto con información nacional.",
    category: "transporte",
    icon: "transport",
  },
  {
    id: "redes",
    title: "Busco una red de apoyo",
    action: "Buscar redes de apoyo",
    description:
      "Grupos y espacios comunitarios con información pública para contactarlos.",
    category: "comunidad",
    icon: "community",
  },
  {
    id: "vida-adulta",
    title: "Busco apoyos para la vida adulta",
    action: "Buscar recursos para adultos",
    description:
      "Explorá todas las categorías filtrando por adultez. Los recursos sin edades informadas no aparecen en ese filtro.",
    category: "",
    age: "Adultez",
    icon: "life",
  },
] as const;
