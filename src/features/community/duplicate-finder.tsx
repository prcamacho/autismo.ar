"use client";
import Link from "next/link";
import { unstable_isUnrecognizedActionError } from "next/navigation";
import { useState, useTransition } from "react";
import { findPossibleDuplicates } from "./actions";
import { getProvinceName } from "@/lib/geography";
import styles from "@/components/ui.module.css";
import formStyles from "./contribution-form.module.css";

type Matches = Awaited<ReturnType<typeof findPossibleDuplicates>>;

export function DuplicateFinder({ name }: { name: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Matches | null>(null);
  const [searched, setSearched] = useState("");
  const [outdated, setOutdated] = useState(false);

  function checkMatches() {
    start(async () => {
      try {
        setResult(await findPossibleDuplicates(name));
        setSearched(name);
      } catch (error) {
        if (!unstable_isUnrecognizedActionError(error)) throw error;
        setOutdated(true);
        setResult(null);
      }
    });
  }

  return (
    <div className={formStyles.matches}>
      <div className={styles.actions}>
        <button
          type="button"
          className="button button-secondary"
          aria-describedby="match-hint"
          disabled={pending || outdated || name.trim().length < 3}
          onClick={checkMatches}
        >
          {pending ? "Buscando…" : "Comprobar coincidencias"}
        </button>
        <Link href="/directorio" target="_blank" className="text-link">
          Explorar el directorio ↗
          <span className="sr-only"> (otra pestaña)</span>
        </Link>
      </div>
      <p id="match-hint" className={styles.meta}>
        Si ya existe una ficha, podés corregirla desde el Directorio.
      </p>
      <div aria-live="polite">
        {outdated && (
          <p>
            El sitio se actualizó y no pudimos buscar coincidencias. Podés
            consultar el Directorio en otra pestaña sin perder lo que
            escribiste.
          </p>
        )}
        {!pending && result && searched === name && (
          <>
            {result.status !== "ready" ? (
              <p>La búsqueda no está disponible. Volvé a intentar más tarde.</p>
            ) : result.data.length ? (
              <>
                <p>Revisá estas fichas antes de crear una nueva.</p>
                <ul>
                  {result.data.map((r) => (
                    <li key={r.slug}>
                      <Link
                        className="text-link"
                        href={`/directorio/${r.slug}`}
                        target="_blank"
                      >
                        {r.name} ·{" "}
                        {[r.locality, getProvinceName(r.province)]
                          .filter(Boolean)
                          .join(", ") || "Todo el país"}{" "}
                        ↗<span className="sr-only"> (otra pestaña)</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>
                No encontramos coincidencias con ese nombre. Probá también
                variantes antes de crear una ficha.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
