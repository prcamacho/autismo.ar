import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListChecks, ShieldCheck } from "lucide-react";
import { PageIntro } from "@/components/page-intro";
import { ContributionForm } from "@/features/community/contribution-form";
import { ConnectionNotice } from "@/components/connection-notice";
import { categories } from "@/lib/catalog";
import { getProvinceName } from "@/lib/geography";
import { getSupabaseStatus } from "@/lib/supabase/config";
import { getViewer } from "@/features/auth/session";
import { AccountLink } from "@/features/auth/account-link";
import {
  getResource,
  getResourceRevision,
} from "@/features/resources/repository";
import type { ResourceInput } from "@/features/resources/validation";
import styles from "@/components/ui.module.css";
import formStyles from "@/features/community/contribution-form.module.css";
import { getServiceCatalog } from "@/features/services/repository";
import { getPlaces } from "@/features/locations/catalog";

export const metadata: Metadata = { title: "Aportar información" };
export default async function ContributePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  const catalog = await getServiceCatalog();
  const resourceId = typeof params.ficha === "string" ? params.ficha : "";
  const resource = resourceId ? await getResource(resourceId) : null;
  if (resourceId && resource?.status === "ready" && !resource.data) notFound();
  const province =
    typeof params.provincia === "string" && getProvinceName(params.provincia)
      ? params.provincia
      : "";
  const category = categories.find((c) => c.id === params.categoria)?.id;
  const service = catalog.data.find((item) => item.id === params.service);
  let requestedPlace = null;
  try {
    requestedPlace =
      typeof params.place === "string" ? getPlaces([params.place])[0] : null;
  } catch {}
  let defaults: Partial<ResourceInput> = resource?.data?.data || {
    categoryIds: category ? [category] : [],
    serviceIds: service ? [service.id] : [],
    province: requestedPlace?.province ?? province,
    locality: requestedPlace?.name ?? "",
    placeId: requestedPlace?.id ?? "",
    scope: requestedPlace ? "local" : province ? "province" : "national",
  };
  let source = resource?.data?.source_url || "";
  const restore = Number(params.version);
  if (params.version !== undefined && resource?.data) {
    if (
      typeof params.version !== "string" ||
      !Number.isInteger(restore) ||
      restore < 1 ||
      restore >= resource.data.version
    )
      notFound();
    const revision = await getResourceRevision(resource.data.id, restore);
    if (revision.status !== "ready") {
      return (
        <div className="container section">
          <h1>No pudimos recuperar esa versión</h1>
          <ConnectionNotice status={revision.status} />
          <p>
            El formulario no se abrió con otros datos. Podés reintentar o volver
            a la ficha.
          </p>
          <a
            className="button"
            href={`/aportar?ficha=${encodeURIComponent(resourceId)}&version=${restore}`}
          >
            Volver a intentar
          </a>
          <Link
            className="text-link"
            href={`/directorio/${resource.data.slug}`}
          >
            Volver a la ficha
          </Link>
        </div>
      );
    }
    if (!revision.data) notFound();
    defaults = revision.data.data;
    source = revision.data.source_url;
  }
  const status = resource?.status || getSupabaseStatus();
  let initialPlace = null;
  try {
    initialPlace = defaults.placeId ? getPlaces([defaults.placeId])[0] : null;
  } catch {}
  const available = status === "ready" && catalog.status === "ready";
  const form = (
    <ContributionForm
      services={catalog.data}
      initialPlace={initialPlace}
      key={`${resource?.data?.id || "new"}:${resource?.data?.version || 0}:${restore || 0}:${category || ""}:${province}:${defaults.locality || ""}`}
      defaults={defaults}
      resourceId={resource?.data?.id}
      version={resource?.data?.version}
      sourceUrl={source}
      canSubmit={Boolean(viewer && available)}
    />
  );
  return (
    <>
      <PageIntro
        eyebrow="Aportar información"
        title={resourceId ? "Corregir una ficha" : "Aportar al directorio"}
        description={
          resourceId
            ? "Indicá qué dato cambió y dónde se puede comprobar."
            : "Ayudá a otras personas a encontrar servicios, instituciones y redes de apoyo."
        }
      />
      <div className="container section-small">
        <div className={styles.stack}>
          <ConnectionNotice status={status} />
          {catalog.status !== status && (
            <ConnectionNotice status={catalog.status} />
          )}
          {resourceId && !resource?.data ? (
            <p>
              No pudimos cargar la ficha que querés corregir. Volvé a abrirla
              desde el directorio.
            </p>
          ) : (
            <div className={styles.layout}>
              {available && !viewer ? (
                <div className={styles.stack}>
                  <section className={styles.card}>
                    <h2>¿Qué necesitás para aportar?</h2>
                    <ol className={formStyles.preparation}>
                      <li>
                        <strong>Ingresá con tu correo.</strong> Te enviamos un
                        código y volvés a esta página.
                      </li>
                      <li>
                        <strong>Contá qué ofrece el recurso y dónde.</strong> Si
                        ya tiene una ficha, podés proponer una corrección.
                      </li>
                      <li>
                        <strong>Agregá un enlace público.</strong> Sirve para
                        verificar la información antes de publicarla.
                      </li>
                    </ol>
                    <div className={styles.actions}>
                      <AccountLink className="button">
                        Ingresar o crear mi cuenta
                      </AccountLink>
                      {!resourceId && (
                        <Link className="text-link" href="/directorio">
                          Ver si ya hay una ficha
                        </Link>
                      )}
                    </div>
                  </section>
                  <details className={formStyles.disclosure}>
                    <summary>Ver el formulario sin enviar</summary>
                    {form}
                  </details>
                </div>
              ) : (
                form
              )}
              <aside className={styles.stack}>
                {!viewer && available && (
                  <div className={styles.card}>
                    <h3>¿Querés publicar otra cosa?</h3>
                    <Link
                      className="text-link"
                      href="/busquedas/nueva?tipo=request"
                    >
                      Buscar un profesional
                    </Link>
                    <Link
                      className="text-link"
                      href="/busquedas/nueva?tipo=offer"
                    >
                      Ofrecer mis servicios
                    </Link>
                    <Link className="text-link" href="/articulos/nuevo">
                      Escribir un artículo
                    </Link>
                  </div>
                )}
                <div className={styles.card}>
                  <ListChecks size={25} aria-hidden="true" />
                  <h3>Un aporte, varias miradas</h3>
                  <p>
                    Primero revisamos privacidad y pertinencia. Después otras
                    personas corroboran los datos. Moderación decide su
                    publicación.
                  </p>
                  <Link href="/comunidad" className="text-link">
                    Cómo construimos la información
                  </Link>
                </div>
                {viewer && (
                  <div className={styles.card}>
                    <ShieldCheck size={25} aria-hidden="true" />
                    <h3>Compartir con cuidado</h3>
                    <p>
                      Usá datos de contacto públicos. Evitá compartir
                      información médica, domicilios particulares o datos de
                      menores.
                    </p>
                  </div>
                )}
              </aside>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
