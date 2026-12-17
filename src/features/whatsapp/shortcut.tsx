"use client";

import Link from "next/link";
import { ArrowRight, MessageCircleMore } from "lucide-react";
import { useSearchSelection } from "@/features/services/search-selection";
import { whatsappHref } from "./href";
import styles from "./shortcut.module.css";

export function WhatsAppShortcut() {
  const { province } = useSearchSelection();

  return (
    <Link
      href={whatsappHref(province)}
      prefetch={false}
      className={styles.shortcut}
    >
      <article>
        <MessageCircleMore
          className={styles.icon}
          size={30}
          aria-hidden="true"
        />
        <h2>Grupos de WhatsApp</h2>
        <p>Compartí experiencias y conocé recursos de tu zona.</p>
        <span className={styles.action}>
          Ver grupos por provincia <ArrowRight size={17} aria-hidden="true" />
        </span>
      </article>
    </Link>
  );
}
