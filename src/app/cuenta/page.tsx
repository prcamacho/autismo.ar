import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/page-intro";
import { getViewer } from "@/features/auth/session";
import { returnPath } from "@/features/auth/return-path";
import { getExchangeContext } from "@/features/exchanges/repository";
import { DeleteExchangeAccountForm } from "@/features/exchanges/components/contact-forms";
import { DeletionPending } from "@/features/exchanges/components/participation-notice";
import { getSupabaseStatus } from "@/lib/supabase/config";
import { SignInForm } from "@/features/auth/sign-in-form";
import { signOut } from "@/features/auth/actions";
import { getProposals, getReports } from "@/features/community/repository";
import { ConnectionNotice } from "@/components/connection-notice";
import { ProposalCard } from "@/features/community/components";
import { Pagination } from "@/components/pagination";
import { readPage, PAGE_SIZE } from "@/lib/pagination";
import { formatDate } from "@/lib/format";
import styles from "@/components/ui.module.css";
export const metadata: Metadata = {
  title: "Mi cuenta",
  robots: { index: false, follow: false },
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await getViewer();
  const params = await searchParams;
  const page = readPage(params.pagina);
  const destination = returnPath(params.volver);
  if (!viewer)
    return (
      <>
        <PageIntro
          eyebrow="Mi cuenta"
          title="Ingresá o creá tu cuenta"
          description="Usá tu correo y un código de un solo uso. Si es tu primera vez, creamos tu cuenta al confirmar el código."
        />
        <div className="container section-small">
          <div className={styles.narrow}>
            {getSupabaseStatus() === "ready" ? (
              <div className={styles.card}>
                {destination !== "/cuenta" && (
                  <p>Al ingresar vas a volver a la página donde estabas.</p>
                )}
                <SignInForm destination={destination} />
              </div>
            ) : (
              <div className={styles.stack}>
                <ConnectionNotice status={getSupabaseStatus()} />
                <Link href="/aportar" className="button">
                  Ver el formulario de aportes
                </Link>
              </div>
            )}
          </div>
        </div>
      </>
    );
  const [proposals, reports, context] = await Promise.all([
    getProposals({ author: viewer.id, page }),
    getReports(page, viewer.id),
    getExchangeContext(),
  ]);
  return (
    <>
      <PageIntro
        eyebrow="Mi cuenta"
        title={context.deletionPending ? "Baja en curso" : "¿Qué querés hacer?"}
        description={
          context.deletionPending
            ? "Tu solicitud ya está registrada."
            : "Publicá un aviso, revisá tus mensajes o compartí información con la comunidad."
        }
      />
      <div className="container section-small">
        <div className={styles.stack}>
          <div className={styles.topline}>
            <span className={styles.meta} style={{ overflowWrap: "anywhere" }}>
              Sesión: {viewer.email} ·{" "}
              {viewer.moderator ? "Moderación" : "Colaborador/a"}
            </span>
            <form action={signOut}>
              <button className="button button-secondary" type="submit">
                Cerrar sesión
              </button>
            </form>
          </div>
          {context.deletionPending ? (
            <DeletionPending />
          ) : (
            <>
              <nav className={styles.cards} aria-label="Participar">
                <div className={styles.card}>
                  <h2>Avisos y contacto</h2>
                  <Link
                    className="text-link"
                    href="/busquedas/nueva?tipo=request"
                  >
                    Publicar una búsqueda
                  </Link>
                  <Link
                    className="text-link"
                    href="/busquedas/nueva?tipo=offer"
                  >
                    Publicar disponibilidad
                  </Link>
                  <Link className="text-link" href="/mensajes">
                    Mis mensajes
                  </Link>
                  <Link
                    className="text-link"
                    href="/busquedas/mis-publicaciones"
                  >
                    Mis búsquedas y disponibilidad
                  </Link>
                  <Link className="text-link" href="/busquedas/perfil">
                    Mi perfil profesional
                  </Link>
                  {viewer.moderator && (
                    <Link className="text-link" href="/busquedas/moderar">
                      Moderar publicaciones
                    </Link>
                  )}
                </div>
                <div className={styles.card}>
                  <h2>Artículos</h2>
                  <Link className="text-link" href="/articulos/nuevo">
                    Escribir un artículo
                  </Link>
                  <Link className="text-link" href="/cuenta/articulos">
                    Mis artículos
                  </Link>
                  <Link className="text-link" href="/cuenta/perfil-autor">
                    Mi perfil de autor
                  </Link>
                </div>
                <div className={styles.card}>
                  <h2>Directorio</h2>
                  <Link className="text-link" href="/aportar">
                    Aportar información
                  </Link>
                  <Link className="text-link" href="/comunidad/revisar">
                    Ayudar a revisar
                  </Link>
                  <Link className="text-link" href="/comunidad">
                    Colaborar
                  </Link>
                </div>
              </nav>
              <h2>Mis aportes</h2>
              <ConnectionNotice status={proposals.status} />
              {proposals.status === "ready" && proposals.data.length === 0 && (
                <div className={styles.card}>
                  <h3>
                    {page > 1
                      ? "No hay más aportes en esta página"
                      : "Tu primer aporte puede ser un dato pequeño"}
                  </h3>
                  <p>
                    Un contacto público, una escuela o un servicio que todavía
                    no tiene ficha. Buscalo primero en el directorio.
                  </p>
                  <Link href="/directorio" className="text-link">
                    Explorar el directorio →
                  </Link>
                </div>
              )}
              <div className="content-grid">
                {proposals.data.slice(0, PAGE_SIZE).map((p) => (
                  <ProposalCard key={p.id} proposal={p} />
                ))}
              </div>
              <h2>Mis reportes</h2>
              <ConnectionNotice status={reports.status} />
              {reports.status === "ready" && reports.data.length === 0 && (
                <p className={styles.meta}>No hay reportes en esta página.</p>
              )}
              {reports.data.slice(0, PAGE_SIZE).map((report) => (
                <article key={report.id} className={styles.card}>
                  <span className={styles.status}>
                    {report.status === "open"
                      ? "Pendiente de moderación"
                      : "Revisado"}{" "}
                    · {formatDate(report.created_at)}
                  </span>
                  <p>{report.reason}</p>
                  {report.decision_note && (
                    <p>
                      <strong>Respuesta:</strong> {report.decision_note}
                    </p>
                  )}
                </article>
              ))}
              <Pagination
                page={page}
                hasMore={
                  proposals.data.length > PAGE_SIZE ||
                  reports.data.length > PAGE_SIZE
                }
                href="/cuenta"
              />
              <section
                className={styles.section}
                id="eliminar-cuenta"
                aria-label="Eliminar mi cuenta"
              >
                {context.status === "ready" && <DeleteExchangeAccountForm />}
                {context.status === "unavailable" && (
                  <p role="status">
                    No pudimos comprobar el estado de tu cuenta. Recargá la
                    página antes de solicitar la baja.
                  </p>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
