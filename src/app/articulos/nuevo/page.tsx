import Link from "next/link";
import { getViewer } from "@/features/auth/session";
import { AccountLink } from "@/features/auth/account-link";
import { getArticleStatus } from "@/features/articles/config";
import { getOwnProfile } from "@/features/articles/repository";
import {
  ArticleConnectionNotice,
  ArticleNav,
} from "@/features/articles/components";
import { ArticleEditor } from "@/features/articles/article-editor";
import { saveArticle } from "@/features/articles/actions";
import editorStyles from "@/features/articles/articles.module.css";

export const metadata = {
  title: "Escribir un artículo",
  robots: { index: false, follow: false },
};
export default async function NewArticlePage() {
  const status = getArticleStatus();
  const viewer = status === "ready" ? await getViewer() : null;
  const profile = viewer ? await getOwnProfile(viewer.id) : null;
  return (
    <div className="container section-small">
      <div className={editorStyles.workspace}>
        <header className={editorStyles.editorIntro}>
          <Link href="/articulos" className="text-link">
            ← Artículos
          </Link>
          <h1>Escribir un artículo</h1>
          <p>El borrador es privado. La publicación requiere revisión.</p>
        </header>
        <ArticleConnectionNotice status={status} />
        {!viewer && (
          <p>
            {status === "ready" && (
              <>
                Para guardar el borrador,{" "}
                <AccountLink className="text-link">
                  ingresá con tu correo
                </AccountLink>{" "}
                antes de escribir.{" "}
              </>
            )}
            Si salís de esta página o la recargás, se pierde lo que escribiste.
          </p>
        )}
        {viewer && !profile?.data && (
          <p>
            Antes de enviar a revisión,{" "}
            <Link href="/cuenta/perfil-autor" className="text-link">
              completá tu perfil de autor
            </Link>
            .
          </p>
        )}
        <ArticleEditor
          canSave={Boolean(viewer)}
          cafecitoAvailable={Boolean(profile?.data?.cafecito_approved)}
          saveAction={saveArticle}
        />
        <ArticleNav />
      </div>
    </div>
  );
}
