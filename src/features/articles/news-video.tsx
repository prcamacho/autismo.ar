"use client";
import { useState } from "react";
import styles from "./articles.module.css";

export function NewsVideo({ id, title }: { id: string; title: string }) {
  const [failed, setFailed] = useState(false);
  const base = "/api/articulos/" + id + "/video/";
  return (
    <figure className={styles.newsVideo}>
      {failed ? (
        <p role="status">
          El video no se pudo cargar. Podés leer la información en la nota.
        </p>
      ) : (
        <video
          {...{ loading: "lazy" }}
          width="1080"
          height="1920"
          controls
          playsInline
          preload="none"
          aria-label={"Resumen en video. " + title}
          poster={base + "portada.jpg"}
          src={base + "reel.mp4"}
          onError={() => setFailed(true)}
        >
          <track
            default
            kind="captions"
            src={base + "subtitulos.vtt"}
            srcLang="es"
            label="Español"
          />
        </video>
      )}
      <figcaption>
        Resumen en 3D creado con ayuda de IA y voz sintética de Supertonic 3
      </figcaption>
    </figure>
  );
}
