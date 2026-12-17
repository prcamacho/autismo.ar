"use client";

import { useEffect, useRef } from "react";
import styles from "./ui.module.css";

export function ActionRecovery({
  listing = false,
  formVisible = true,
}: {
  listing?: boolean;
  formVisible?: boolean;
}) {
  const summary = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    summary.current?.focus();
  }, []);

  return (
    <div className={`${styles.feedback} ${styles.stack}`}>
      <p ref={summary} tabIndex={-1}>
        <strong>El sitio se actualizó.</strong> No pudimos confirmar el envío.{" "}
        {formVisible &&
          "Dejá esta pestaña abierta para consultar lo que completaste."}
      </p>
      <p>
        {listing
          ? "Antes de volver a enviarlo, comprobá en Mis publicaciones si el aviso quedó como querías."
          : "Antes de volver a intentarlo, comprobá el resultado del envío."}{" "}
        {formVisible &&
          "Si hace falta, pasá los datos al formulario actualizado."}
      </p>
      <div className={styles.actions}>
        {listing && (
          <a
            className="text-link"
            href="/busquedas/mis-publicaciones"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ver Mis publicaciones en otra pestaña
          </a>
        )}
        {/* A document navigation loads the current bundle with the same route
            and query, without closing this form or sharing its values. */}
        <a
          className="button button-secondary"
          href="#contenido"
          target="_blank"
          rel="noopener noreferrer"
        >
          Abrir la versión actual en otra pestaña
        </a>
      </div>
    </div>
  );
}
