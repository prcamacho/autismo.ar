import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUp, ArrowUpRight, MessageCircle } from "lucide-react";
import { guides } from "@/features/guides/guides";
import { GuideIcon, GuideNav } from "@/features/guides/guide-nav";
import { guidePath, guideTopics } from "@/features/guides/topics";
import { publicMetadata } from "@/lib/indexing";
import styles from "@/features/guides/guides.module.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}

async function readGuide(params: Props["params"]) {
  const { slug } = await params;
  const guide = guides.find((entry) => entry.slug === slug);
  if (!guide) notFound();
  return guide;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await readGuide(params);
  return {
    ...publicMetadata(guidePath(guide.slug)),
    title: guide.title,
    description: guide.summary,
    openGraph: {
      type: "article",
      title: guide.title,
      description: guide.summary,
      locale: "es_AR",
      siteName: "autismo.ar",
    },
  };
}

export default async function GuidePage({ params }: Props) {
  const { slug, title, summary, steps, example, note } =
    await readGuide(params);
  return (
    <div className={`container ${styles.reader}`}>
      <article className={styles.article} aria-labelledby="guia">
        <Link className="text-link" href="/recursos">
          <ArrowLeft size={17} aria-hidden="true" /> Todas las guías
        </Link>
        <header>
          <div className={styles.kicker}>
            <GuideIcon slug={slug} />
            {guideTopics[slug]}
          </div>
          <h1 id="guia" tabIndex={-1}>
            {title}
          </h1>
          <p className={styles.lead}>{summary}</p>
          <p className={styles.reviewed}>
            Fuentes consultadas el{" "}
            <time dateTime="2026-12-17">17 de diciembre de 2026</time>
          </p>
        </header>
        <ol className={styles.steps}>
          {steps.map((step, index) => (
            <li key={step.title}>
              <h2>
                <span aria-hidden="true">{index + 1}</span>
                {step.title}
              </h2>
              <p>{step.text}</p>
              <ul
                className={styles.sources}
                aria-label={`Fuentes del paso ${index + 1}`}
              >
                {step.sources.map(({ label, url }) => (
                  <li key={url}>
                    <a href={url}>
                      {label} <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <section className={styles.example}>
          <h2>
            <MessageCircle aria-hidden="true" size={21} /> Un ejemplo
          </h2>
          <p>{example}</p>
        </section>
        <p className={styles.note}>{note}</p>
        <div className={styles.back}>
          <a className="text-link" href="#guia">
            Volver arriba <ArrowUp size={16} aria-hidden="true" />
          </a>
          <Link className="text-link" href="/orientacion">
            Buscar recursos por zona
          </Link>
        </div>
      </article>
      <aside className={styles.sidebar}>
        <h2>Guías prácticas</h2>
        <GuideNav current={slug} />
      </aside>
    </div>
  );
}
