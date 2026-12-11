"use client";

import { useId, useRef, useState } from "react";
import { ARTICLE_LIMITS as L, type ArticleBlock } from "./model";
import { EditorTextField, focusEditorItem } from "./editor-fields";
import { TableEditor } from "./table-editor";
import { youtubeVideoId } from "./youtube";
import styles from "./articles.module.css";

const labels: Record<ArticleBlock["type"], string> = {
  paragraph: "Texto",
  heading: "Subtítulo",
  callout: "Recuadro destacado",
  list: "Lista",
  link: "Enlace",
  youtube: "Video de YouTube",
  table: "Tabla",
};

function emptyBlock(type: ArticleBlock["type"]): ArticleBlock {
  switch (type) {
    case "paragraph":
    case "heading":
    case "callout":
      return { type, text: "" };
    case "list":
      return { type, items: [""] };
    case "link":
      return { type, label: "", url: "" };
    case "youtube":
      return { type, label: "", url: "", display: "embed" };
    case "table":
      return { type, headers: ["", ""], rows: [["", ""]] };
  }
}

function BlockFields({
  id,
  block,
  onChange,
}: {
  id: string;
  block: ArticleBlock;
  onChange: (block: ArticleBlock) => void;
}) {
  switch (block.type) {
    case "paragraph":
    case "heading":
    case "callout":
      return (
        <EditorTextField
          id={`${id}-text`}
          label={labels[block.type]}
          value={block.text}
          maxLength={L.text}
          rows={block.type === "heading" ? 2 : 5}
          bold
          onChange={(text) => onChange({ ...block, text })}
        />
      );
    case "list":
      return (
        <EditorTextField
          id={`${id}-items`}
          label="Elementos de la lista"
          value={block.items.join("\n")}
          rows={5}
          maxLength={L.listItems * (L.listItem + 1)}
          hint={`Un elemento por línea. Hasta ${L.listItems} elementos de ${L.listItem} caracteres cada uno.`}
          onChange={(text) => onChange({ ...block, items: text.split("\n") })}
        />
      );
    case "link":
      return (
        <>
          <EditorTextField
            id={`${id}-label`}
            label="Texto del enlace"
            value={block.label}
            maxLength={L.linkLabel}
            onChange={(label) => onChange({ ...block, label })}
          />
          <EditorTextField
            id={`${id}-url`}
            label="Dirección del enlace"
            type="url"
            value={block.url}
            maxLength={L.url}
            hint="Usá una dirección completa que comience con https:// o http://."
            onChange={(url) => onChange({ ...block, url })}
          />
        </>
      );
    case "table":
      return <TableEditor id={id} value={block} onChange={onChange} />;
    case "youtube":
      return (
        <>
          <EditorTextField
            id={`${id}-label`}
            label="Título del video"
            value={block.label}
            maxLength={L.linkLabel}
            onChange={(label) => onChange({ ...block, label })}
          />
          <EditorTextField
            id={`${id}-url`}
            label="Enlace de YouTube"
            type="url"
            value={block.url}
            invalid={Boolean(block.url.trim()) && !youtubeVideoId(block.url)}
            maxLength={L.url}
            hint="Pegá el enlace HTTPS de un video, Short o transmisión. No pegues código HTML."
            onChange={(url) => onChange({ ...block, url })}
          />
          {block.url.trim() && !youtubeVideoId(block.url) && (
            <p className={styles.error} role="status">
              Revisá el enlace: debe apuntar a un video de YouTube, no a un
              canal o una lista.
            </p>
          )}
          <div className={styles.field}>
            <label htmlFor={`${id}-display`}>Cómo mostrar el video</label>
            <select
              id={`${id}-display`}
              value={block.display}
              onChange={(event) =>
                onChange({
                  ...block,
                  display: event.target.value as "link" | "embed",
                })
              }
            >
              <option value="embed">Dentro del artículo</option>
              <option value="link">Como enlace a YouTube</option>
            </select>
            <p className={styles.hint}>
              El reproductor se carga cuando la persona lo solicita. Siempre
              queda disponible el enlace a YouTube. El video y sus cambios
              requieren revisión.
            </p>
          </div>
        </>
      );
  }
}

export function BlockEditor({
  blocks,
  onChange,
}: {
  blocks: ArticleBlock[];
  onChange: (blocks: ArticleBlock[]) => void;
}) {
  const prefix = useId();
  const insertMenu = useRef<HTMLDetailsElement>(null);
  const [removed, setRemoved] = useState<{
    block: ArticleBlock;
    index: number;
  } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const loneParagraph =
    blocks.length === 1 && blocks[0].type === "paragraph" ? blocks[0] : null;

  function move(index: number, offset: number) {
    const target = index + offset;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
    setAnnouncement(`Bloque movido a la posición ${target + 1}.`);
    focusEditorItem(`${prefix}-${target}`);
  }
  function remove(index: number) {
    setRemoved({ block: blocks[index], index });
    onChange(blocks.filter((_, i) => i !== index));
    setAnnouncement("Bloque quitado. Podés deshacer esta acción.");
    const nextIndex =
      index < blocks.length - 1 ? index : Math.max(0, index - 1);
    focusEditorItem(`${prefix}-${nextIndex}`);
  }
  function add(type: ArticleBlock["type"]) {
    if (insertMenu.current) insertMenu.current.open = false;
    // The empty editor already offers a paragraph. Store it only after typing.
    if (type !== "paragraph" || blocks.length > 0) {
      onChange([...blocks, emptyBlock(type)]);
      setAnnouncement(`Se agregó el bloque «${labels[type]}».`);
    }
    focusEditorItem(`${prefix}-${blocks.length}`);
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend className="sr-only">Contenido del artículo</legend>
      {blocks.length === 0 || loneParagraph ? (
        <div id={`${prefix}-0`} className={styles.field}>
          <EditorTextField
            id={`${prefix}-0-text`}
            label="Texto del artículo"
            value={loneParagraph?.text ?? ""}
            maxLength={L.text}
            rows={7}
            bold
            onChange={(text) =>
              onChange(text ? [{ type: "paragraph", text }] : [])
            }
          />
          {loneParagraph && (
            <div className={styles.toolbar}>
              <button
                type="button"
                className={styles.smallButton}
                onClick={() => remove(0)}
              >
                Quitar texto
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.blocks}>
          {blocks.map((block, index) => (
            <div key={index} className={styles.block} id={`${prefix}-${index}`}>
              <div className={styles.blockTop}>
                <h3>
                  {index + 1}. {labels[block.type]}
                </h3>
                <div className={styles.toolbar}>
                  <button
                    type="button"
                    className={styles.smallButton}
                    aria-label={`Subir bloque ${index + 1}`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    ↑ Subir
                  </button>
                  <button
                    type="button"
                    className={styles.smallButton}
                    aria-label={`Bajar bloque ${index + 1}`}
                    disabled={index === blocks.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    ↓ Bajar
                  </button>
                  <button
                    type="button"
                    className={styles.smallButton}
                    aria-label={`Quitar bloque ${index + 1}`}
                    onClick={() => remove(index)}
                  >
                    Quitar
                  </button>
                </div>
              </div>
              <BlockFields
                id={`${prefix}-${index}`}
                block={block}
                onChange={(value) =>
                  onChange(blocks.map((b, i) => (i === index ? value : b)))
                }
              />
            </div>
          ))}
        </div>
      )}
      <details ref={insertMenu} className={styles.insertContent}>
        <summary>Agregar contenido</summary>
        <div className={styles.toolbar}>
          {(Object.keys(labels) as ArticleBlock["type"][]).map((type) => (
            <button
              key={type}
              type="button"
              className={styles.smallButton}
              disabled={blocks.length >= L.blocks}
              onClick={() => add(type)}
            >
              {labels[type]}
            </button>
          ))}
        </div>
      </details>
      {removed && (
        <div>
          <button
            type="button"
            className={styles.smallButton}
            disabled={blocks.length >= L.blocks}
            onClick={() => {
              const next = [...blocks];
              const index = Math.min(removed.index, blocks.length);
              next.splice(index, 0, removed.block);
              onChange(next);
              setRemoved(null);
              setAnnouncement("Se recuperó el bloque quitado.");
              focusEditorItem(`${prefix}-${index}`);
            }}
          >
            Deshacer último bloque quitado
          </button>
        </div>
      )}
      {blocks.length >= L.blocks - 1 && (
        <p className={styles.hint}>
          {blocks.length} de {L.blocks} bloques
        </p>
      )}
      <p className="sr-only" role="status">
        {announcement}
      </p>
    </fieldset>
  );
}
