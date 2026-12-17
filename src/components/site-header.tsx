"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { AccountLink } from "@/features/auth/account-link";
import { Menu, Plus, X } from "lucide-react";
import { PuzzleMark } from "@/components/puzzle-mark";
import { ThemeToggle } from "@/components/theme-toggle";

const links = [
  { href: "/orientacion", label: "Por dónde empezar" },
  { href: "/directorio", label: "Búsquedas", related: "/busquedas" },
  { href: "/recursos", label: "Guías" },
  { href: "/articulos", label: "Artículos" },
  { href: "/comunidad", label: "Colaborar" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <header
      className="site-header"
      onKeyDown={(event) => {
        if (menuOpen && event.key === "Escape") {
          setMenuOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setMenuOpen(false);
      }}
    >
      <div className="container header-inner">
        <Link
          className="brand"
          href="/"
          aria-label="autismo.ar — Inicio"
          onClick={() => setMenuOpen(false)}
        >
          <PuzzleMark className="brand-mark" />
          <span>
            autismo<span className="brand-domain">.ar</span>
          </span>
        </Link>
        <button
          ref={toggle}
          type="button"
          className="menu-toggle icon-button"
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <nav
          id="main-navigation"
          aria-label="Navegación principal"
          className={`navigation ${menuOpen ? "is-open" : ""}`}
        >
          {links.map(({ href, label, related }) => (
            <Link
              key={href}
              href={href}
              aria-current={
                pathname === href
                  ? "page"
                  : pathname.startsWith(`${href}/`) ||
                      (related &&
                        (pathname === related ||
                          pathname.startsWith(`${related}/`)))
                    ? "location"
                    : undefined
              }
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </Link>
          ))}
          <AccountLink
            className="account-link"
            aria-current={pathname.startsWith("/cuenta") ? "page" : undefined}
            onClick={() => setMenuOpen(false)}
          >
            Mi cuenta
          </AccountLink>
          <Link
            className="button button-small"
            href="/aportar"
            onClick={() => setMenuOpen(false)}
          >
            <Plus size={17} aria-hidden="true" /> Aportar información
          </Link>
        </nav>
        <div className="header-actions" onFocus={() => setMenuOpen(false)}>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
