"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { IconDotsVertical } from "@/components/ui/Icons";

export type RowAction =
  | { kind: "link"; key: string; label: string; href: string }
  | {
      kind: "button";
      key: string;
      label: string;
      onClick: () => void;
      destructive?: boolean;
      disabled?: boolean;
    };

/** Menú contextual de "..." para acciones por fila de tabla -- generaliza
 * el mismo patrón backdrop+panel de AdminSectionMenu.tsx (ese solo soporta
 * links de navegación; este además soporta acciones onClick, necesarias
 * para "Eliminar venta", que no navega a ningún lado). */
export function RowActionsMenu({ actions, label = "Acciones" }: { actions: RowAction[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // El panel se ubica contra la ventana (position: fixed) y no contra el
  // botón: así no lo recorta el overflow de .admin-table-wrap, no se sale por
  // los costados y, si abajo no hay lugar (última fila), abre hacia arriba.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const trigger = triggerRef.current;
      const panel = panelRef.current;
      if (!trigger || !panel) return;
      const margin = 8;
      const gap = 6;
      const anchor = trigger.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = panel;
      const viewportWidth = document.documentElement.clientWidth;
      const left = Math.max(margin, Math.min(anchor.right - width, viewportWidth - width - margin));
      const below = anchor.bottom + gap;
      const fitsBelow = below + height <= window.innerHeight - margin;
      const top = fitsBelow ? below : Math.max(margin, anchor.top - gap - height);
      Object.assign(panel.style, {
        position: "fixed",
        top: `${top}px`,
        left: `${left}px`,
        right: "auto",
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  // Navegación por teclado (pedido explícito de la especificación) -- el
  // backdrop ya cierra con un click afuera, esto suma Escape sin necesidad
  // de hacer foco en el backdrop (que no es focusable a propósito, para no
  // robarle una parada al tab).
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="admin-section-menu">
      <button
        ref={triggerRef}
        type="button"
        className="admin-icon-btn"
        aria-label={open ? `Cerrar ${label.toLowerCase()}` : label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <IconDotsVertical className="icon--sm" />
      </button>

      {open ? (
        <>
          <button
            type="button"
            className="admin-section-menu__backdrop"
            aria-label="Cerrar menú"
            onClick={() => setOpen(false)}
          />
          <div ref={panelRef} className="admin-section-menu__panel">
            {actions.map((action) =>
              action.kind === "link" ? (
                <Link
                  key={action.key}
                  href={action.href}
                  className="admin-section-menu__item"
                  onClick={() => setOpen(false)}
                >
                  {action.label}
                </Link>
              ) : (
                <button
                  key={action.key}
                  type="button"
                  className="admin-section-menu__item"
                  style={action.destructive ? { color: "var(--sale)" } : undefined}
                  disabled={action.disabled}
                  onClick={() => {
                    setOpen(false);
                    action.onClick();
                  }}
                >
                  {action.label}
                </button>
              ),
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
