"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasPermission, ROLE_LABELS, type AdminRole } from "@/lib/admin-auth";
import { AdminNav, adminSectionLabel } from "@/components/admin/AdminNav";
import { AdminHeartbeat } from "@/components/admin/AdminHeartbeat";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { AdminProfileMenu, getInitials } from "@/components/admin/AdminProfileMenu";
import { AdminTopbarSearch } from "@/components/admin/AdminTopbarSearch";
import { IconChevron, IconClose, IconExternal, IconMenu } from "@/components/ui/Icons";

const SIDEBAR_COLLAPSE_KEY = "hattrick.admin.sidebarCollapsed";

export function AdminShell({
  role,
  name,
  children,
}: {
  role: AdminRole;
  name: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Al navegar a otra sección, el menú móvil se cierra solo.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // El colapso del sidebar de escritorio se recuerda entre sesiones (mismo
  // criterio que el rango de fechas de DateRangeFilter.tsx) -- se lee recién
  // en un efecto, no en el estado inicial, para no romper el render del
  // servidor (localStorage no existe ahí).
  useEffect(() => {
    const saved = window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY);
    if (saved === "true") setCollapsed(true);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((v) => {
      window.localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(!v));
      return !v;
    });
  };

  const canSearch =
    hasPermission(role, "sales.read") ||
    hasPermission(role, "products.read") ||
    hasPermission(role, "customers.read");

  return (
    <div className="admin-shell">
      <AdminHeartbeat />
      <aside
        className="admin-sidebar"
        data-open={menuOpen ? "true" : "false"}
        data-collapsed={collapsed ? "true" : "false"}
      >
        <div className="admin-sidebar__brand">
          <div className="admin-sidebar__logo">
            <span className="admin-sidebar__logo-bolt" aria-hidden="true">
              ⚡
            </span>
            <span className="admin-sidebar__logo-text">Hattrick</span>
          </div>
          <button
            type="button"
            className="admin-sidebar__collapse-btn"
            aria-label={collapsed ? "Expandir menú" : "Contraer menú"}
            onClick={toggleCollapsed}
          >
            <IconChevron className="icon--sm" />
          </button>
        </div>
        <AdminNav role={role} />
        <div className="admin-sidebar__foot">
          {/* Solo visible en mobile (ver .admin-sidebar__mobile-profile en
              globals.css) -- en desktop el perfil vive en el topbar
              (AdminProfileMenu). Acá no hace falta otro desplegable: el
              cajón entero ya es la "revelación", así que nombre/rol/cerrar
              sesión se muestran directo, sin anidar un menú dentro de otro. */}
          <div className="admin-sidebar__mobile-profile">
            <span className="admin-sidebar__mobile-profile-avatar">
              {getInitials(name) || "?"}
            </span>
            <div className="admin-sidebar__mobile-profile-identity">
              <span className="admin-sidebar__mobile-profile-name">{name}</span>
              <span className="admin-sidebar__mobile-profile-role">
                {ROLE_LABELS[role] ?? role}
              </span>
            </div>
            <AdminLogoutButton className="admin-sidebar__mobile-profile-logout" />
          </div>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="admin-sidebar__store-link"
          >
            <IconExternal className="icon--sm" />
            <span className="admin-sidebar__foot-label">Tienda online</span>
          </a>
        </div>
      </aside>

      {menuOpen ? (
        <button
          type="button"
          className="admin-sidebar__backdrop"
          aria-label="Cerrar menú"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-burger"
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? (
              <IconClose className="icon--sm" />
            ) : (
              <IconMenu className="icon--sm" />
            )}
          </button>

          <nav className="admin-breadcrumb" aria-label="Ruta actual">
            <Link href="/gestion-ssjblue">Panel</Link>
            {pathname !== "/gestion-ssjblue" ? (
              <>
                <span aria-hidden="true">/</span>
                <span className="admin-breadcrumb__current">
                  {adminSectionLabel(pathname)}
                </span>
              </>
            ) : null}
          </nav>

          {canSearch ? <AdminTopbarSearch /> : <div className="admin-topbar__spacer" />}

          <AdminProfileMenu name={name} role={role} />
        </header>
        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
