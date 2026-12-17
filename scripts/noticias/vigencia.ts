import { fuentes, normal, origenValido, pagina } from "./fuentes";
import { retirarAgendaTest, type EstadoNoticiaTest } from "./publicar-test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export function baja(texto: string, titulo: string, localidad: string) {
  const noticia = normal(texto),
    evento = normal(titulo).split(" invita a la ")[1];
  if (
    !evento ||
    !noticia.includes(normal(localidad)) ||
    !noticia.includes(evento)
  )
    return;
  const cerca = noticia.slice(
    Math.max(0, noticia.lastIndexOf(evento) - 90),
    noticia.lastIndexOf(evento) + evento.length + 650,
  );
  if (
    /\b(?:no se suspende|no se cancela|en caso de |si llueve|podria suspenderse|sujeta a)\b/.test(
      cerca,
    )
  )
    return;
  if (
    /\b(?:se reprograma la jornada|se posterga la jornada|jornada (?:fue |queda |ha sido )?(?:reprogramada|postergada)|se reprogramo la jornada)\b/.test(
      cerca,
    )
  )
    return "reprogramacion";
  if (
    /\b(?:se (?:cancela|suspende|suspendio|cancelo) la jornada|jornada (?:fue |queda |ha sido )?(?:suspendida|cancelada))\b/.test(
      cerca,
    )
  )
    return "cancelacion";
}

// No tenemos una hora de cierre estructurada. El mismo día puede haber terminado.
export function permiteDifusion(
  row: Pick<EstadoNoticiaTest, "id" | "expiresOn" | "agendaDate">,
  hoy: string,
  agendasVerificadas: ReadonlySet<string>,
) {
  if (row.expiresOn && row.expiresOn < hoy) return false;
  return (
    !row.agendaDate || (row.agendaDate > hoy && agendasVerificadas.has(row.id))
  );
}

export async function revisarAgenda(
  row: EstadoNoticiaTest,
  raiz: string,
  retirar = retirarAgendaTest,
) {
  const source = fuentes.find(
    (s) =>
      s.province === row.province &&
      s.locality === row.locality &&
      origenValido(s, row.sourceUrl),
  );
  if (!source || !/^[a-f0-9]{64}$/.test(row.key))
    throw new Error("Falta acreditar el origen");
  const doc = JSON.parse(
    await readFile(join(raiz, row.key, "entrada.json"), "utf8"),
  );
  if (
    doc.sourceUrl !== row.sourceUrl ||
    doc.key !== row.key ||
    doc.theme !== "agenda"
  )
    throw new Error("La agenda guardada no coincide");
  const html = await pagina({
    source,
    link: row.sourceUrl,
    body: "",
    date: "",
    title: doc.title,
  });
  const reason = baja(html, doc.title, row.locality);
  if (!reason) return;
  return retirar(row, reason);
}
