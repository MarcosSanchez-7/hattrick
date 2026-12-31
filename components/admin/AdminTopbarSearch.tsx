"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconClose, IconSearch } from "@/components/ui/Icons";
import type { SearchResponse, SearchResultGroup } from "@/app/api/admin/search/route";

const GROUPS: { key: keyof SearchResponse; label: string }[] = [
  { key: "sales", label: "Ventas" },
  { key: "products", label: "Artículos" },
  { key: "customers", label: "Clientes" },
];

/** Buscador global del topbar -- datos reales vía /api/admin/search (ver
 * ese route handler para el filtrado por permiso de cada grupo). Debounce
 * de 250ms para no disparar una consulta por cada tecla; AbortController
 * para que una respuesta vieja que llega tarde no pise un resultado más
 * nuevo si el admin sigue tipeando. */
export function AdminTopbarSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  // Solo importa en mobile (ver .admin-topbar-search en globals.css) -- en
  // desktop la barra completa ya está siempre visible, este estado no tiene
  // ningún efecto ahí.
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResult(null);
      setLoading(false);
      abortRef.current?.abort();
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("search failed");
        const data = (await res.json()) as SearchResponse;
        setResult(data);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setResult({ sales: [], products: [], customers: [] });
        }
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setMobileOpen(false);
      }
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMobileOpen(false);
        inputRef.current?.blur();
      }
    };
    // Atajo real (no solo decorativo): Ctrl/Cmd+K enfoca el buscador desde
    // cualquier pantalla del admin, como indica el badge "Ctrl K" del input.
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMobileOpen(true);
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onEscape);
    document.addEventListener("keydown", onShortcut);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onEscape);
      document.removeEventListener("keydown", onShortcut);
    };
  }, []);

  const totalMatches = result
    ? result.sales.length + result.products.length + result.customers.length
    : 0;

  const goTo = (item: SearchResultGroup) => {
    setOpen(false);
    setQuery("");
    setResult(null);
    router.push(item.href);
  };

  return (
    <div className="admin-topbar-search-wrap" ref={containerRef}>
      {/* Solo visible en mobile -- la lupa arranca como ícono (ver pedido
          explícito: "hazla inicialmente como ícono y al tocarla se
          despliega"), la barra completa de abajo reemplaza el resto del
          topbar al tocarla (ver .admin-topbar-search--mobile-open). En
          desktop este botón queda oculto por CSS y nunca se monta la razón
          de ser de mobileOpen. */}
      <button
        type="button"
        className="admin-topbar-search__trigger"
        aria-label="Buscar"
        onClick={() => {
          setMobileOpen(true);
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
      >
        <IconSearch className="icon--sm" />
      </button>

      <div
        className={`admin-topbar-search${mobileOpen ? " admin-topbar-search--mobile-open" : ""}`}
      >
        <IconSearch className="icon--sm admin-topbar-search__icon" />
        <input
          ref={inputRef}
          type="search"
          placeholder="Buscar venta, artículo o cliente..."
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          aria-label="Buscar venta, artículo o cliente"
        />
        <kbd className="admin-topbar-search__kbd">Ctrl K</kbd>
        <button
          type="button"
          className="admin-topbar-search__close"
          aria-label="Cerrar búsqueda"
          onClick={() => {
            setMobileOpen(false);
            setOpen(false);
            setQuery("");
            setResult(null);
          }}
        >
          <IconClose className="icon--sm" />
        </button>
      </div>

      {open && query.trim().length >= 2 ? (
        <div className="admin-topbar-search__panel" role="listbox">
          {loading ? (
            <p className="admin-topbar-search__empty">Buscando...</p>
          ) : totalMatches === 0 ? (
            <p className="admin-topbar-search__empty">Sin resultados para &ldquo;{query}&rdquo;.</p>
          ) : (
            GROUPS.map(({ key, label }) => {
              const items = result?.[key] ?? [];
              if (items.length === 0) return null;
              return (
                <div key={key} className="admin-topbar-search__group">
                  <p className="admin-topbar-search__group-title">{label}</p>
                  {items.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="admin-topbar-search__item"
                      onClick={(e) => {
                        e.preventDefault();
                        goTo(item);
                      }}
                    >
                      <span>{item.label}</span>
                      <span className="meta">{item.meta}</span>
                    </Link>
                  ))}
                </div>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
