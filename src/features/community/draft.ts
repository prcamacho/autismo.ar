import { proposalInputSchema } from "@/features/resources/validation";

export const DRAFT_MAX_BYTES = 30000;
const format = "autismo.ar/proposal-v1";

const invalidDraft =
  "No pudimos leer este borrador. Elegí un archivo JSON de un aporte al Directorio de autismo.ar.";

export function parseDraft(text: string, resourceId: string, version: number) {
  if (new TextEncoder().encode(text).length > DRAFT_MAX_BYTES) {
    throw new Error("El archivo es demasiado grande para ser un borrador.");
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(invalidDraft);
  }
  const parsed = proposalInputSchema.safeParse(raw);
  if (
    !raw ||
    typeof raw !== "object" ||
    !("format" in raw) ||
    raw.format !== format ||
    !parsed.success
  ) {
    throw new Error(invalidDraft);
  }
  if (
    parsed.data.resourceId !== resourceId ||
    parsed.data.baseVersion !== version
  ) {
    throw new Error(
      "Este borrador pertenece a otra ficha o versión. Abrí la ficha correspondiente; si cambió, prepará una corrección sobre la versión actual.",
    );
  }
  return parsed.data;
}
