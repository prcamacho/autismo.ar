import type { Metadata } from "next";
import { publicMetadata } from "@/lib/indexing";
import Link from "next/link";
import { ArrowRight, Info, MessageCircleMore } from "lucide-react";
import { whatsappHref } from "@/features/whatsapp/href";
import styles from "@/features/whatsapp/shortcut.module.css";
import { SearchHelp } from "@/features/services/search-help";
import { PageIntro } from "@/components/page-intro";
import { SearchForm } from "@/features/services/search-form";
import { searchHref } from "@/features/services/search-href";
import {
  SearchLink,
  SearchSelectionProvider,
} from "@/features/services/search-selection";
import { getServiceCatalog } from "@/features/services/repository";
import { getPlaces } from "@/features/locations/catalog";
import { placeDisplayName } from "@/features/locations/labels";
import { categories } from "@/lib/catalog";
import { getProvinceName } from "@/lib/geography";
import { findCatalogResources } from "@/features/resources/repository";
import { ageGroups } from "@/features/resources/validation";
import { ResourceCard } from "@/features/resources/resource-card";
import { ConnectionNotice } from "@/components/connection-notice";
import { Pagination } from "@/components/pagination";
import { readPage, PAGE_SIZE } from "@/lib/pagination";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  return {
    ...publicMetadata("/directorio", await searchParams),
    title: "Directorio de recursos",
    description:
      "Buscá profesionales, centros, educación, transporte y redes de apoyo por provincia y localidad.",
  };
}

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(
  value: string | string[] | undefined,
  maxLength = 100,
): string {
  return ((Array.isArray(value) ? value[0] : value)?.trim() ?? "").slice(
    0,
    maxLength,
  );
}

export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const catalog = await getServiceCatalog();
  const service = firstValue(params.service, 60);
  const query = catalog.data.find((s) => s.id === service)?.name ?? "";
  const place = firstValue(params.place, 80);
  let selectedPlace = null;
  try {
    selectedPlace = place ? getPlaces([place])[0] : null;
  } catch {}
  const category = firstValue(params.categoria);
  const province = firstValue(params.province ?? params.provincia);
  const locality = selectedPlace ? placeDisplayName(selectedPlace) : "";
  const age = firstValue(params.edad);
  const page = readPage(params.pagina);
  const activeCategory = categories.find((item) => item.id === category);
  const provinceName = getProvinceName(province);
  const hasFilters = Boolean(query || category || province || locality || age);
  const invalidCategory = Boolean(category && !activeCategory);
  const invalidProvince = Boolean(province && !provinceName);
  const missingProvince = Boolean(locality && !province);
  const invalidFilters =
    Boolean(
      (service && !query) ||
      (place && selectedPlace?.province !== province) ||
      params.q ||
      params.localidad ||
      (!service && firstValue(params["service-texto"])) ||
      (!place && firstValue(params["place-texto"])),
    ) ||
    invalidCategory ||
    invalidProvince ||
    missingProvince ||
    Boolean(age && !ageGroups.some((a) => a === age));
  const result = invalidFilters
    ? { data: [], status: "ready" as const }
    : await findCatalogResources({
        service,
        category,
        province,
        place,
        age,
        page,
      });
  const results = result.data.slice(0, PAGE_SIZE);
  const locationLabel = provinceName
    ? locality
      ? `${locality}, ${provinceName}`
      : provinceName
    : "todo el país";

  const resultsHref = searchHref(
    "/directorio",
    { service, province, place: selectedPlace },
    { categoria: category, edad: age },
  );

  const contributionParams = new URLSearchParams();
  if (activeCategory) contributionParams.set("categoria", activeCategory.id);
  if (provinceName) contributionParams.set("provincia", province);
  if (place && provinceName) contributionParams.set("place", place);
  if (service) contributionParams.set("service", service);
  const contributionHref = contributionParams.size
    ? `/aportar?${contributionParams.toString()}`
    : "/aportar";

  let emptyTitle = "Todavía no hay fichas en el directorio";
  let emptyDescription =
    "Podés consultar las guías con fuentes oficiales o buscar profesionales en Avisos.";

  if (hasFilters) {
    emptyTitle = `Todavía no tenemos resultados para ${locationLabel}`;
    emptyDescription =
      "No hay fichas publicadas que coincidan con tu búsqueda. Puede haber servicios en la zona que todavía no figuran acá.";
  }
  if (invalidFilters) {
    emptyTitle = "Revisá los filtros de tu búsqueda";
    emptyDescription = missingProvince
      ? "Para buscar una localidad, elegí primero su provincia. Así evitamos confundir lugares con el mismo nombre."
      : "La búsqueda incluye texto sin seleccionar o una opción que no reconocemos. Elegí una opción del formulario o limpiá los filtros para empezar de nuevo.";
  }

  return (
    <>
      <PageIntro
        eyebrow="Búsquedas"
        title="Directorio de recursos"
        description="Buscá centros, profesionales y redes de apoyo. Para ver quién ofrece atención o pide ayuda, elegí Avisos."
      />
      <section className="section-small container" aria-label="Buscar recursos">
        <SearchSelectionProvider
          key={JSON.stringify({ service, province, place, category, age })}
          initialService={service}
          initialProvince={province}
          initialPlace={selectedPlace}
        >
          <SearchForm
            services={catalog.data}
            status={catalog.status}
            view="directory"
            category={category}
            age={age}
            required={false}
          />
          <details
            className="directory-filters"
            open={Boolean(activeCategory || age)}
          >
            <summary>Filtrar por categoría o edad</summary>
            <nav className="chips" aria-label="Filtrar por categoría">
              <SearchLink
                pathname="/directorio"
                query={{ edad: age }}
                className={`chip${!category ? " is-active" : ""}`}
                aria-current={!category ? "page" : undefined}
              >
                Todas las categorías
              </SearchLink>
              {categories.map((item) => (
                <SearchLink
                  key={item.id}
                  pathname="/directorio"
                  query={{ categoria: item.id, edad: age }}
                  className={`chip${category === item.id ? " is-active" : ""}`}
                  aria-current={category === item.id ? "page" : undefined}
                >
                  {item.name}
                </SearchLink>
              ))}
            </nav>
            <nav className="chips" aria-label="Filtrar por edades atendidas">
              <SearchLink
                pathname="/directorio"
                query={{ categoria: category }}
                className={`chip${!age ? " is-active" : ""}`}
                aria-current={!age ? "page" : undefined}
              >
                Todas las edades
              </SearchLink>
              {ageGroups.map((item) => (
                <SearchLink
                  key={item}
                  pathname="/directorio"
                  query={{ categoria: category, edad: item }}
                  className={`chip${age === item ? " is-active" : ""}`}
                  aria-current={age === item ? "page" : undefined}
                >
                  {item}
                </SearchLink>
              ))}
            </nav>
          </details>
        </SearchSelectionProvider>
        <ConnectionNotice status={result.status} />

        <div id="resultados" tabIndex={-1} className="results-header">
          <div>
            <h2>
              {result.status === "unavailable"
                ? "Búsqueda no disponible"
                : results.length
                  ? `${results.length} recursos en esta página`
                  : "Recursos de la comunidad"}
            </h2>
            <p>
              {invalidFilters ? (
                "Hay filtros que necesitan revisión."
              ) : (
                <>
                  {activeCategory?.name ?? "Todas las categorías"} ·{" "}
                  {locationLabel}
                  {query ? ` · “${query}”` : ""}
                </>
              )}
            </p>
          </div>
          {(hasFilters || invalidFilters) && (
            <Link href="/directorio" className="text-link">
              Limpiar filtros
            </Link>
          )}
        </div>

        {activeCategory?.id === "comunidad" && (
          <Link
            href={whatsappHref(province)}
            prefetch={false}
            className={`text-link ${styles.directoryLink}`}
          >
            <MessageCircleMore size={20} aria-hidden="true" />
            Grupos de WhatsApp por provincia
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}

        {result.status === "unavailable" ? (
          <Link href={resultsHref} className="text-link">
            Volver a intentar
          </Link>
        ) : results.length === 0 ? (
          <SearchHelp
            title={emptyTitle}
            description={emptyDescription}
            category={
              invalidFilters
                ? ""
                : (activeCategory?.id ?? (query ? "profesionales" : ""))
            }
            contributionHref={invalidFilters ? undefined : contributionHref}
            listingsHref={
              invalidFilters
                ? undefined
                : searchHref(
                    "/busquedas",
                    { service, province, place: selectedPlace },
                    { tipo: "offer" },
                  )
            }
            broaderHref={
              !invalidFilters && provinceName
                ? searchHref(
                    "/directorio",
                    {
                      service,
                      province: selectedPlace ? province : "",
                      place: null,
                    },
                    { categoria: category, edad: age },
                  )
                : undefined
            }
            provinceLabel={selectedPlace ? provinceName : undefined}
          />
        ) : (
          <div className="content-grid">
            {results.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        )}
        <Pagination
          page={page}
          hasMore={result.data.length > PAGE_SIZE}
          href={resultsHref}
        />

        {results.length > 0 && (
          <div className="notice">
            <Info size={19} aria-hidden="true" />
            <p>
              Estamos empezando. Los resultados mostrarán los recursos
              registrados en autismo.ar, no un listado completo de los servicios
              de cada lugar. Al elegir una localidad, también se incluirá la
              información nacional y provincial que pueda servirte.
            </p>
          </div>
        )}
      </section>
    </>
  );
}
