import { NextRequest, NextResponse } from "next/server";
import { requireAnyAdmin } from "@/lib/admin-authorize";
import { hasPermission } from "@/lib/admin-auth";
import { getAllCustomers, getAllProducts, getSales } from "@/lib/data";
import { formatPrice } from "@/lib/format";
import { toParaguayDateString } from "@/lib/timezone";

/** DD/MM/AAAA, mismo formato que el resto del admin (SalesTable.tsx usa
 * Intl.DateTimeFormat con las mismas opciones) -- toParaguayDateString()
 * sola da AAAA-MM-DD, perfecta para ordenar/comparar pero inconsistente
 * con lo que ve el admin en la propia tabla. */
function formatSaleDateForSearch(isoString: string): string {
  const [y, m, d] = toParaguayDateString(isoString).split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Buscador global del topbar admin (AdminShell.tsx) -- cada grupo se arma
 * solo si el rol tiene el permiso de LECTURA real de esa entidad
 * (`requireAnyAdmin` solo exige sesión válida; el filtrado fino es acá,
 * mismo criterio que `lib/admin-redact.ts`). Un rol sin ningún permiso de
 * los tres (ej. vendedor) recibe los tres grupos vacíos -- el topbar ya
 * oculta el buscador entero en ese caso, esto es el cierre server-side.
 *
 * Reutiliza los fetchers existentes (getSales/getAllProducts/
 * getAllCustomers) tal cual -- sin SQL nuevo. Cada resultado solo expone
 * los 3 campos que necesita el dropdown (id/label/meta/href), nunca el
 * objeto completo, así costPrice/wholesalePrice/notas internas no llegan
 * al cliente aunque el admin sí pueda verlos en su propia pantalla.
 */

export type SearchResultGroup = {
  id: string;
  label: string;
  meta: string;
  href: string;
};

export type SearchResponse = {
  sales: SearchResultGroup[];
  products: SearchResultGroup[];
  customers: SearchResultGroup[];
};

const MAX_PER_GROUP = 5;
const MIN_QUERY_LENGTH = 2;

export async function GET(request: NextRequest) {
  const check = await requireAnyAdmin();
  if ("error" in check) return check.error;
  const { admin } = check;

  const empty: SearchResponse = { sales: [], products: [], customers: [] };

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < MIN_QUERY_LENGTH) return NextResponse.json(empty);
  const needle = q.toLowerCase();

  const [sales, products, customers] = await Promise.all([
    hasPermission(admin.role, "sales.read") ? getSales() : Promise.resolve([]),
    hasPermission(admin.role, "products.read")
      ? getAllProducts({ includeHidden: true })
      : Promise.resolve([]),
    hasPermission(admin.role, "customers.read") ? getAllCustomers() : Promise.resolve([]),
  ]);

  const salesMatches: SearchResultGroup[] = sales
    .filter(
      (s) =>
        s.customerName?.toLowerCase().includes(needle) ||
        s.customerPhone?.toLowerCase().includes(needle) ||
        s.items.some((item) => item.name.toLowerCase().includes(needle)),
    )
    .slice(0, MAX_PER_GROUP)
    .map((s) => ({
      id: s.id,
      label: s.customerName || s.items[0]?.name || "Venta sin nombre",
      meta: formatSaleDateForSearch(s.soldAt),
      href: `/gestion-ssjblue/ventas/${s.id}`,
    }));

  const productMatches: SearchResultGroup[] = products
    .filter((p) => p.name.toLowerCase().includes(needle))
    .slice(0, MAX_PER_GROUP)
    .map((p) => ({
      id: p.id,
      label: p.name,
      meta: formatPrice(p.price),
      href: `/gestion-ssjblue/productos/${p.id}`,
    }));

  const customerMatches: SearchResultGroup[] = customers
    .filter(
      (c) => c.name.toLowerCase().includes(needle) || c.phone?.toLowerCase().includes(needle),
    )
    .slice(0, MAX_PER_GROUP)
    .map((c) => ({
      id: c.id,
      label: c.name,
      meta: c.phone ?? "",
      href: `/gestion-ssjblue/clientes/${c.id}`,
    }));

  const response: SearchResponse = {
    sales: salesMatches,
    products: productMatches,
    customers: customerMatches,
  };
  return NextResponse.json(response);
}
