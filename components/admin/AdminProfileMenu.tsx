"use client";

import { useState } from "react";
import { ROLE_LABELS, type AdminRole } from "@/lib/admin-auth";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { IconChevron } from "@/components/ui/Icons";

/** Mismo patrón backdrop+panel que AdminSectionMenu.tsx / RowActionsMenu.tsx
 * -- acceso al perfil administrativo existente (nombre, rol, cerrar sesión)
 * desde el topbar, en vez de solo en el pie del sidebar. */
export function AdminProfileMenu({ name, role }: { name: string; role: AdminRole }) {
  const [open, setOpen] = useState(false);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="admin-section-menu admin-profile-menu">
      <button
        type="button"
        className="admin-profile-menu__trigger"
        aria-label="Perfil administrativo"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="admin-profile-menu__avatar">{initials || "?"}</span>
        <IconChevron className="icon--sm" />
      </button>

      {open ? (
        <>
          <button
            type="button"
            className="admin-section-menu__backdrop"
            aria-label="Cerrar menú"
            onClick={() => setOpen(false)}
          />
          <div className="admin-section-menu__panel admin-profile-menu__panel">
            <div className="admin-profile-menu__identity">
              <span className="admin-profile-menu__name">{name}</span>
              <span className="admin-profile-menu__role">{ROLE_LABELS[role] ?? role}</span>
            </div>
            <AdminLogoutButton className="admin-section-menu__item admin-profile-menu__logout" />
          </div>
        </>
      ) : null}
    </div>
  );
}
