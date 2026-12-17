import type { Metadata } from "next";
import {
  SearchLink,
  SearchSelectionProvider,
} from "@/features/services/search-selection";
import { Pagination } from "@/components/pagination";
import { PageIntro } from "@/components/page-intro";
import { readPage } from "@/lib/pagination";
import { getPlaces } from "@/features/locations/catalog";
import {
  getExchangeContext,
  searchListings,
} from "@/features/exchanges/repository";
import { EXCHANGE_LIMITS } from "@/features/exchanges/model";
import {
  EmptyPanel,
  ExchangeNotice,
  ExchangeNav,
  ListingCard,
  SignInNotice,
  privateMetadata,
} from "@/features/exchanges/components/shared";
import { SearchForm } from "@/features/services/search-form";
import { SearchHelp } from "@/features/services/search-help";
import { DeletionPending } from "@/features/exchanges/components/participation-notice";
import { getServiceCatalog } from "@/features/services/repository";
import { getProvinceName } from "@/lib/geography";
import styles from "@/features/exchanges/exchanges.module.css";

export const metadata: Metadata = {
  ...privateMetadata,
  title: "Avisos de búsqueda y disponibilidad",
};
const string = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : "";

export default async function SearchesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const kind = params.tipo === "request" ? "request" : "offer";
  const service = string(params.service);
  const province = string(params.province);
  const place = string(params.place);
  const modality = ["presencial", "virtual", "mixta"].includes(
    string(params.modality),
  )
    ? string(params.modality)
    : "";
  const availability = ["available", "limited"].includes(
    string(params.availability),
  )
    ? string(params.availability)
    : "";
  const page = readPage(params.pagina);
  const [context, catalog] = await Promise.all([
    getExchangeContext(),
    getServiceCatalog(),
  ]);
  let validPlace = !place;
  try {
    validPlace = !place || getPlaces([place])[0]?.province === province;
  } catch {}
  const invalidFilters = Boolean(
    params.q ||
    (service && !catalog.data.some((s) => s.id === service)) ||
    (province && !getProvinceName(province)) ||
    !validPlace ||
    (string(params["service-texto"]) && !service) ||
    (string(params["place-texto"]) && !place),
  );
  const restricted = kind === "request" && !context.viewer;
  const result =
    restricted || invalidFilters
      ? { status: context.status, data: [] }
      : await searchListings({
          kind,
          service,
          province,
          place,
          modality,
          availability,
          page,
        });
  let selectedPlaces: ReturnType<typeof getPlaces> = [];
  try {
    selectedPlaces = place ? getPlaces([place]) : [];
  } catch {
    /* An unknown URL filter never becomes a fabricated location. */
  }
  const href = `/busquedas?${new URLSearchParams({ tipo: kind, service, province, place, modality, availability })}`;
  const broader = new URLSearchParams({ tipo: kind });
  if (service) broader.set("service", service);
  if (place && province) broader.set("province", province);
  if (modality) broader.set("modality", modality);
  if (availability) broader.set("availability", availability);
  return (
    <>
      <PageIntro
        eyebrow="Búsquedas"
        title="Avisos"
        description={
          context.deletionPending
            ? "Consultá disponibilidad profesional y pedidos de apoyo."
            : "Consultá disponibilidad profesional y pedidos de apoyo. También podés publicar tu propio aviso."
        }
      />
      <section className="section-small container" aria-label="Buscar avisos">
        <SearchSelectionProvider
          key={href}
          initialService={service}
          initialProvince={province}
          initialPlace={selectedPlaces[0] ?? null}
        >
          <SearchForm
            services={catalog.data}
            status={catalog.status}
            initialKind={kind}
            required={false}
            view="listings"
            modality={modality}
            availability={availability}
          />
          <div
            id="resultados"
            tabIndex={-1}
            className={`${styles.stack} ${styles.searchResults}`}
          >
            {context.deletionPending ? (
              <DeletionPending />
            ) : (
              <div className={styles.actions}>
                <SearchLink
                  pathname="/busquedas/nueva"
                  query={{ tipo: "request" }}
                  className="button"
                >
                  Publicar una búsqueda
                </SearchLink>
                <SearchLink
                  pathname="/busquedas/nueva"
                  query={{ tipo: "offer" }}
                  className="button button-secondary"
                >
                  Publicar disponibilidad
                </SearchLink>
              </div>
            )}
            <h2>
              {kind === "request"
                ? "Solicitudes de apoyo"
                : "Avisos de disponibilidad"}
            </h2>
            {invalidFilters && (
              <EmptyPanel title="Elegí opciones válidas del catálogo">
                <p>
                  Seleccioná el servicio y la ubicación en el formulario para
                  buscar.
                </p>
              </EmptyPanel>
            )}
            <ExchangeNotice status={result.status} />
            {restricted && context.status === "ready" ? (
              <SignInNotice />
            ) : !invalidFilters &&
              result.status === "ready" &&
              result.data.length === 0 ? (
              <SearchHelp
                title="Todavía no hay publicaciones para esta búsqueda"
                description={
                  context.deletionPending
                    ? "Probá con otra zona o servicio."
                    : kind === "offer"
                      ? "Podés publicar qué apoyo necesitás. Si otra persona quiere escribirte, vos decidís si aceptás el contacto."
                      : "Podés publicar tu disponibilidad para que quienes buscan apoyo encuentren tus horarios."
                }
                category={kind === "offer" ? "profesionales" : ""}
                broaderHref={province ? `/busquedas?${broader}` : undefined}
                provinceLabel={place ? getProvinceName(province) : undefined}
              />
            ) : null}
            <div className={styles.cards}>
              {result.data.slice(0, EXCHANGE_LIMITS.pageSize).map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
            <Pagination
              page={page}
              hasMore={result.data.length > EXCHANGE_LIMITS.pageSize}
              href={href}
            />
            <ExchangeNav current="/busquedas" />
          </div>
        </SearchSelectionProvider>
      </section>
    </>
  );
}
