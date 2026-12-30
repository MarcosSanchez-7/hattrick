"use client";

import { IconChevron } from "@/components/ui/Icons";

const PAGE_SIZE_OPTIONS = [10, 25, 50];

/**
 * Paginación puramente de presentación -- el padre (SalesTable.tsx hoy,
 * cualquier otra tabla admin mañana) sigue siendo dueño de los datos
 * filtrados completos; esto solo decide qué rebanada mostrar. Clave para
 * cumplir "la paginación no debe alterar los totales ni los filtros":
 * totalItems/el cálculo de totales vive siempre sobre el arreglo COMPLETO
 * ya filtrado, nunca sobre la página visible.
 */
export function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const from = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);

  const pageNumbers = (() => {
    const pages: (number | "...")[] = [];
    const add = (n: number) => pages.push(n);
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) add(i);
      return pages;
    }
    add(1);
    if (page > 3) pages.push("...");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) add(i);
    if (page < totalPages - 2) pages.push("...");
    add(totalPages);
    return pages;
  })();

  return (
    <div className="admin-pagination">
      <p className="meta admin-pagination__summary">
        Mostrando {from}–{to} de {totalItems} venta{totalItems !== 1 ? "s" : ""}
      </p>

      <div className="admin-pagination__controls">
        <label className="admin-pagination__size">
          Filas por página:
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Filas por página"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <div className="admin-pagination__pages">
          <button
            type="button"
            className="admin-pagination__nav"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Página anterior"
          >
            <IconChevron className="icon--sm admin-pagination__nav-icon--prev" />
          </button>
          {pageNumbers.map((p, i) =>
            p === "..." ? (
              <span key={`ellipsis-${i}`} className="admin-pagination__ellipsis">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                className="admin-pagination__page"
                data-active={p === page ? "true" : "false"}
                onClick={() => onPageChange(p)}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Página ${p}`}
              >
                {p}
              </button>
            ),
          )}
          <button
            type="button"
            className="admin-pagination__nav"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Página siguiente"
          >
            <IconChevron className="icon--sm admin-pagination__nav-icon--next" />
          </button>
        </div>
      </div>
    </div>
  );
}
