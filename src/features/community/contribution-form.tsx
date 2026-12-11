"use client";

import { useActionState, useState, startTransition } from "react";
import Link from "next/link";
import { Upload } from "lucide-react";
import type { ResourceInput } from "@/features/resources/validation";
import { submitProposal } from "./actions";
import { type ActionResult } from "@/lib/result";
import styles from "@/components/ui.module.css";
import { ContributionFields } from "./contribution-fields";
import { DRAFT_MAX_BYTES, parseDraft } from "./draft";
import type { Service } from "@/features/services/model";
import type { Place } from "@/features/locations/model";

type Defaults = Partial<ResourceInput>;
export function ContributionForm({
  defaults = {},
  resourceId = "",
  version = 0,
  sourceUrl = "",
  canSubmit,
  services,
  initialPlace,
}: {
  defaults?: Defaults;
  resourceId?: string;
  version?: number;
  sourceUrl?: string;
  canSubmit: boolean;
  services: Service[];
  initialPlace?: Place | null;
}) {
  const [initial, setInitial] = useState({
    data: defaults,
    sourceUrl,
    note: "",
    key: 0,
    place: initialPlace,
  });
  const [scope, setScope] = useState(defaults.scope || "national");
  const [name, setName] = useState(defaults.name || "");
  const [localMessage, setLocalMessage] = useState("");
  const [state, dispatch, pending] = useActionState<ActionResult, FormData>(
    submitProposal,
    {},
  );
  async function importDraft(file?: File) {
    if (!file) return;
    if (file.size > DRAFT_MAX_BYTES) {
      setLocalMessage("El archivo es demasiado grande para ser un borrador.");
      return;
    }
    try {
      const draft = parseDraft(await file.text(), resourceId, version);
      let place: Place | null = null;
      if (draft.resource.placeId) {
        const response = await fetch(
          `/api/ubicaciones?${new URLSearchParams({ ids: draft.resource.placeId })}`,
        );
        if (!response.ok)
          throw new Error(
            "No pudimos recuperar la localidad del borrador. Volvé a intentar.",
          );
        const result = await response.json();
        place =
          result.places?.find(
            (item: Place) => item.id === draft.resource.placeId,
          ) ?? null;
        if (!place || place.province !== draft.resource.province)
          throw new Error(
            "La localidad del borrador no coincide con su provincia.",
          );
      }
      setInitial((previous) => ({
        data: draft.resource,
        sourceUrl: draft.sourceUrl,
        note: draft.note,
        key: previous.key + 1,
        place,
      }));
      setScope(draft.resource.scope);
      setName(draft.resource.name);
      setLocalMessage(
        "Borrador cargado. Revisá los datos y confirmá el permiso para compartirlos.",
      );
    } catch (error) {
      setLocalMessage(
        error instanceof Error
          ? error.message
          : "No pudimos leer este borrador.",
      );
    }
  }
  if (state.ok && state.id)
    return (
      <div className={`${styles.card} ${styles.stack}`} role="status">
        <span className={styles.status}>En moderación</span>
        <h2>Gracias por sumar información</h2>
        <p>{state.message}</p>
        <Link className="button" href={`/comunidad/aportes/${state.id}`}>
          Seguir mi aporte
        </Link>
        <Link href="/comunidad" className="text-link">
          Volver a Colaborar
        </Link>
      </div>
    );
  return (
    <form
      className={`${styles.card} ${styles.form}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!canSubmit || pending) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      <div className={styles.topline}>
        <h2>{resourceId ? "Proponer una corrección" : "Sumar un recurso"}</h2>
        <span className={styles.status}>
          {canSubmit ? "Revisión antes de publicar" : "Envío no disponible"}
        </span>
      </div>
      {!canSubmit && (
        <p className={styles.meta}>
          Si salís de esta página o la recargás, se pierden los datos que
          completaste.
        </p>
      )}
      <p className={styles.meta}>
        Los campos con * son obligatorios. Dejá vacíos los datos que no conocés.
      </p>
      <fieldset disabled={pending} key={initial.key} className={styles.stack}>
        <input type="hidden" name="resourceId" value={resourceId} />
        <input type="hidden" name="baseVersion" value={version} />
        <ContributionFields
          defaults={initial.data}
          resourceId={resourceId}
          name={name}
          onNameChange={setName}
          scope={scope}
          onScopeChange={setScope}
          sourceUrl={initial.sourceUrl}
          note={initial.note}
          services={services}
          initialPlace={initial.place}
        />
        {canSubmit && (
          <div className={styles.actions}>
            <button className="button" type="submit">
              {pending ? "Enviando…" : "Enviar a revisión"}
            </button>
          </div>
        )}
        <details className={styles.details}>
          <summary>
            <Upload size={16} aria-hidden="true" /> Cargar un borrador anterior
          </summary>
          <div className="form-field">
            <label htmlFor="draft-file">Archivo del borrador (.json)</label>
            <input
              type="file"
              id="draft-file"
              accept="application/json,.json"
              onChange={(e) => void importDraft(e.target.files?.[0])}
            />
          </div>
        </details>
      </fieldset>
      <div aria-live="polite">
        {state.message && <p className={styles.feedback}>{state.message}</p>}
        {localMessage && <p className={styles.feedback}>{localMessage}</p>}
      </div>
      <noscript>
        Este formulario necesita JavaScript para cargar un borrador anterior o
        enviar un aporte.
      </noscript>
    </form>
  );
}
