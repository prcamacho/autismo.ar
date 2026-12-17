"use client";
import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Megaphone, Search } from "lucide-react";
import { PROVINCES } from "@/lib/geography";
import { CatalogCombobox } from "@/components/catalog-combobox";
import type { Place } from "@/features/locations/model";
import {
  namesakeHint,
  placeDisplayName,
  placeOptionLabel,
} from "@/features/locations/labels";
import type { Service } from "./model";
import { ServicePicker } from "./service-picker";
import { SearchLink, useSearchSelection } from "./search-selection";
import styles from "./search-form.module.css";

type SearchView = "directory" | "listings";

function SearchViews({ view }: { view: SearchView }) {
  return (
    <nav className={styles.views} aria-label="Vistas de Búsquedas">
      {(
        [
          ["directory", "/directorio", "Directorio de recursos", BookOpen],
          ["listings", "/busquedas", "Avisos", Megaphone],
        ] as const
      ).map(([key, pathname, label, Icon]) => {
        const content = (
          <>
            <Icon size={18} aria-hidden="true" />
            {label}
          </>
        );
        return view === key ? (
          <span key={key} aria-current="page">
            {content}
          </span>
        ) : (
          <SearchLink key={key} pathname={pathname}>
            {content}
          </SearchLink>
        );
      })}
    </nav>
  );
}

export function PlacePicker({
  province,
  onProvinceChange,
  initialPlace = null,
  onPlaceChange,
  placeName = "place",
  required = false,
}: {
  province: string;
  onProvinceChange: (province: string) => void;
  initialPlace?: Place | null;
  onPlaceChange?: (place: Place | null) => void;
  placeName?: string;
  required?: boolean;
}) {
  const id = useId();
  const [selected, setSelected] = useState<Place | null>(initialPlace);
  const [query, setQuery] = useState(
    initialPlace ? placeDisplayName(initialPlace) : "",
  );
  const term = selected?.name ?? query.replace(/·/g, " ");
  const [places, setPlaces] = useState<Place[]>(
    initialPlace ? [initialPlace] : [],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!province) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(
          `/api/ubicaciones?${new URLSearchParams({ province, q: term })}`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error("locations");
        const result = await response.json();
        if (!Array.isArray(result.places)) throw new Error("locations");
        if (!controller.signal.aborted) setPlaces(result.places);
      } catch {
        if (!controller.signal.aborted)
          setError("No pudimos cargar las localidades.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [province, term, retry]);
  return (
    <>
      <div className={styles.field}>
        <label htmlFor={`${id}-province`}>
          Provincia{required ? " (obligatorio)" : ""}
        </label>
        <select
          id={`${id}-province`}
          name="province"
          value={province}
          required={required}
          onChange={(event) => {
            onProvinceChange(event.target.value);
            setSelected(null);
            setQuery("");
            setPlaces([]);
            setError("");
            onPlaceChange?.(null);
          }}
        >
          <option value="">
            {required ? "Elegí una provincia" : "Todo el país"}
          </option>
          {PROVINCES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <CatalogCombobox
          label={
            province === "ciudad-autonoma-de-buenos-aires"
              ? "Barrio"
              : "Localidad"
          }
          name={placeName}
          value={selected}
          query={query}
          onQueryChange={setQuery}
          options={places.map((p) => ({
            id: p.id,
            name: placeOptionLabel(p),
            hint: p.distinction ? namesakeHint : undefined,
          }))}
          onSelect={(option) => {
            const place = places.find((p) => p.id === option?.id) ?? null;
            setSelected(place);
            onPlaceChange?.(place);
          }}
          disabled={!province}
          required={required}
          loading={loading}
          error={error}
          placeholder={province ? "Elegí una localidad" : "Elegí una provincia"}
          emptyText="Probá con otro nombre de localidad o partido."
        />
        {error && (
          <button
            type="button"
            className="text-link"
            onClick={() => setRetry((x) => x + 1)}
          >
            Reintentar localidades
          </button>
        )}
      </div>
    </>
  );
}

export function SearchForm({
  services,
  status = "ready",
  initialKind = "offer",
  view,
  category = "",
  age = "",
  required = true,
  modality = "",
  availability = "",
}: {
  services: Service[];
  status?: string;
  initialKind?: "offer" | "request";
  view?: SearchView;
  category?: string;
  age?: string;
  required?: boolean;
  modality?: string;
  availability?: string;
}) {
  const id = useId();
  const [kind, setKind] = useState(initialKind);
  const {
    service,
    setService,
    province,
    setProvince,
    place,
    setPlace,
    updateFilter,
  } = useSearchSelection();
  const router = useRouter();
  const home = !view;
  const homeCatalogUnavailable = home && status !== "ready";
  const directory = view === "directory";
  return (
    <>
      {view && <SearchViews view={view} />}
      <search>
        <form
          action={
            directory ? "/directorio#resultados" : "/busquedas#resultados"
          }
          method="get"
          className={styles.form}
          aria-label={directory ? "Buscar en el directorio" : "Buscar avisos"}
        >
          {!directory && (
            <fieldset className={styles.modes}>
              <legend className="sr-only">Qué querés encontrar</legend>
              {[
                [
                  "offer",
                  view === "listings"
                    ? "Disponibilidad profesional"
                    : "Busco apoyo",
                ],
                [
                  "request",
                  view === "listings"
                    ? "Solicitudes de apoyo"
                    : "Soy profesional",
                ],
              ].map(([value, label]) => (
                <div key={value}>
                  <input
                    id={`${id}-${value}`}
                    type="radio"
                    name="tipo"
                    value={value}
                    checked={kind === value}
                    onChange={() => {
                      setKind(value as "offer" | "request");
                      updateFilter("tipo", value);
                    }}
                  />
                  <label htmlFor={`${id}-${value}`}>{label}</label>
                </div>
              ))}
            </fieldset>
          )}
          <div className={styles.grid}>
            <ServicePicker
              services={services}
              value={service}
              onChange={setService}
              label={
                kind === "request"
                  ? "¿De qué especialidad buscás solicitudes?"
                  : "¿Qué servicio necesitás?"
              }
              required={required}
              disabled={homeCatalogUnavailable}
              requestLink="no-match"
            >
              {home &&
                (kind === "offer" ? (
                  <a
                    className={`text-link ${styles.browseLink}`}
                    href="#explorar"
                  >
                    Explorar el directorio por categoría
                  </a>
                ) : (
                  <SearchLink
                    className={`text-link ${styles.browseLink}`}
                    pathname="/busquedas"
                    query={{ tipo: "request" }}
                  >
                    Ver solicitudes de apoyo
                  </SearchLink>
                ))}
            </ServicePicker>
            <PlacePicker
              province={province}
              onProvinceChange={setProvince}
              onPlaceChange={setPlace}
              initialPlace={place}
            />
            <button
              type="submit"
              className={`button ${styles.submit}`}
              disabled={homeCatalogUnavailable}
            >
              <Search size={18} aria-hidden="true" /> Buscar
            </button>
          </div>
          {status !== "ready" && (
            <p className={styles.error} role="status">
              No pudimos cargar el catálogo.{" "}
              {home ? (
                <button
                  type="button"
                  className={styles.retry}
                  onClick={() => router.refresh()}
                >
                  Volver a intentar
                </button>
              ) : (
                <Link href={directory ? "/directorio" : "/busquedas"}>
                  Volver a intentar
                </Link>
              )}
            </p>
          )}
          {directory && (
            <>
              <input type="hidden" name="categoria" value={category} />
              <input type="hidden" name="edad" value={age} />
            </>
          )}
          {view === "listings" && (
            <details
              className={styles.advanced}
              open={Boolean(modality || availability)}
            >
              <summary>Más filtros</summary>
              <div className={styles.filters}>
                <div className={styles.field}>
                  <label htmlFor={`${id}-modality`}>Modalidad</label>
                  <select
                    id={`${id}-modality`}
                    name="modality"
                    defaultValue={modality}
                    onChange={(event) =>
                      updateFilter("modality", event.target.value)
                    }
                  >
                    <option value="">Todas</option>
                    <option value="presencial">Presencial</option>
                    <option value="virtual">Virtual</option>
                    <option value="mixta">Presencial y virtual</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor={`${id}-availability`}>
                    {kind === "request"
                      ? "Estado de la necesidad"
                      : "Disponibilidad"}
                  </label>
                  <select
                    id={`${id}-availability`}
                    name="availability"
                    defaultValue={availability}
                    onChange={(event) =>
                      updateFilter("availability", event.target.value)
                    }
                  >
                    <option value="">Cualquiera</option>
                    <option value="available">Disponible</option>
                    <option value="limited">Limitada</option>
                  </select>
                </div>
              </div>
            </details>
          )}
        </form>
      </search>
    </>
  );
}
