import Link from "next/link";
import {
  DELIVERY_STATUSES,
  PAYMENT_STATUSES,
  SALE_CHANNELS,
  lineProfit,
  lineTotal,
  type Sale,
} from "@/lib/catalog";
import { getSales, getSetting } from "@/lib/data";
import { DEFAULT_SALE_STATUS_COLORS } from "@/lib/settings";
import { SalesTable } from "@/components/admin/SalesTable";
import { AdminBackLink } from "@/components/admin/AdminBackLink";
import { DateRangeFilter } from "@/components/admin/DateRangeFilter";
import { KpiCard, type KpiDelta } from "@/components/admin/KpiCard";
import {
  paraguayDayRangeToUtc,
  previousComparablePeriod,
  todayInParaguay,
} from "@/lib/timezone";
import { formatPrice } from "@/lib/format";
import { requireAdminPageAccess } from "@/lib/admin-authorize";
import { hasPermission } from "@/lib/admin-auth";
import {
  IconBox,
  IconCalendar,
  IconChartBar,
  IconPlus,
  IconReceipt,
  IconWallet,
} from "@/components/ui/Icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ventas" };

function formatDateRangeLabel(from: string, to: string): string {
  const fmt = (d: string) => {
    const [y, m, day] = d.split("-");
    return `${day}/${m}/${y}`;
  };
  return from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`;
}

/** null = sin datos suficientes del período anterior para comparar (ej.
 * cero ventas) -- en ese caso el KpiCard muestra el rango de fechas en vez
 * de inventar un porcentaje (pedido explícito de la especificación). */
function computeDelta(current: number, previous: number): KpiDelta {
  if (previous <= 0) return null;
  const percent = ((current - previous) / previous) * 100;
  return { percent, isPositive: percent >= 0 };
}

function summarize(sales: Sale[]) {
  const rows = sales.flatMap((sale) => sale.items.map((item) => ({ sale, item })));
  return {
    salesCount: sales.length,
    itemsCount: rows.reduce((acc, r) => acc + r.item.quantity, 0),
    totalVenta: rows.reduce((acc, r) => acc + lineTotal(r.item), 0),
    totalGanancia: rows.reduce((acc, r) => acc + lineProfit(r.item), 0),
  };
}

export default async function VentasPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    channel?: string;
    payment?: string;
    delivery?: string;
  }>;
}) {
  const admin = await requireAdminPageAccess("sales.read");
  const canExport = hasPermission(admin.role, "sales.export");
  const canImport = hasPermission(admin.role, "sales.import");

  const { from, to, channel, payment, delivery } = await searchParams;
  const fromDate = from || todayInParaguay();
  const toDate = to || fromDate;
  const prevPeriod = previousComparablePeriod(fromDate, toDate);

  const [sales, previousSales, statusColors] = await Promise.all([
    getSales(paraguayDayRangeToUtc(fromDate, toDate)),
    getSales(paraguayDayRangeToUtc(prevPeriod.from, prevPeriod.to)),
    getSetting("saleStatusColors", DEFAULT_SALE_STATUS_COLORS),
  ]);

  // Canal/pago/entrega se resuelven acá (no en SalesTable) para que el
  // mismo criterio alimente tanto la tabla como los KPIs de arriba y la
  // comparación contra el período anterior sea una comparación real
  // "manzanas con manzanas" (mismos filtros en los dos períodos).
  const matchesFilters = (sale: Sale) =>
    (!channel || sale.channel === channel) &&
    (!payment || sale.paymentStatus === payment) &&
    (!delivery || sale.deliveryStatus === delivery);

  const filteredSales = sales.filter(matchesFilters);
  const filteredPreviousSales = previousSales.filter(matchesFilters);

  const current = summarize(filteredSales);
  const previous = summarize(filteredPreviousSales);
  const periodLabel = formatDateRangeLabel(fromDate, toDate);

  return (
    <>
      <AdminBackLink href="/gestion-ssjblue" label="Panel" />

      <div className="admin-page-head">
        <div className="admin-page-head__title">
          <span className="admin-page-head__icon" aria-hidden="true">
            <IconCalendar className="icon--sm" />
          </span>
          <div>
            <h1 className="h1">Ventas diarias</h1>
            <p className="lead" style={{ marginTop: 4, fontSize: "0.9375rem" }}>
              Registro de ventas físicas y por otros canales. Cada venta
              descuenta el stock de la web automáticamente.
            </p>
          </div>
        </div>
      </div>

      <div className="admin-kpi-row">
        <KpiCard
          icon={<IconReceipt className="icon--sm" />}
          label="Ventas"
          value={String(current.salesCount)}
          delta={computeDelta(current.salesCount, previous.salesCount)}
          periodLabel={periodLabel}
          tone="accent"
        />
        <KpiCard
          icon={<IconBox className="icon--sm" />}
          label="Artículos"
          value={String(current.itemsCount)}
          delta={computeDelta(current.itemsCount, previous.itemsCount)}
          periodLabel={periodLabel}
        />
        <KpiCard
          icon={<IconWallet className="icon--sm" />}
          label="Total de ventas"
          value={formatPrice(current.totalVenta)}
          delta={computeDelta(current.totalVenta, previous.totalVenta)}
          periodLabel={periodLabel}
        />
        <KpiCard
          icon={<IconChartBar className="icon--sm" />}
          label="Ganancia"
          value={formatPrice(current.totalGanancia)}
          delta={computeDelta(current.totalGanancia, previous.totalGanancia)}
          periodLabel={periodLabel}
        />
      </div>

      <div className="admin-toolbar-row">
        <DateRangeFilter
          storageKey="ventas"
          defaultFrom={fromDate}
          defaultTo={toDate}
          resetHref="/gestion-ssjblue/ventas"
          resetLabel="Hoy"
        >
          <select
            name="channel"
            defaultValue={channel ?? ""}
            className="admin-toolbar-select"
            aria-label="Filtrar por canal"
          >
            <option value="">Todos los canales</option>
            {SALE_CHANNELS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            name="payment"
            defaultValue={payment ?? ""}
            className="admin-toolbar-select"
            aria-label="Filtrar por estado de pago"
          >
            <option value="">Todos los pagos</option>
            {PAYMENT_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            name="delivery"
            defaultValue={delivery ?? ""}
            className="admin-toolbar-select"
            aria-label="Filtrar por estado de entrega"
          >
            <option value="">Todas las entregas</option>
            {DELIVERY_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </DateRangeFilter>

        <div className="admin-toolbar-actions">
          {canExport ? (
            <Link
              href={`/api/admin/sales/export?from=${fromDate}&to=${toDate}`}
              className="btn btn--ghost btn--sm"
            >
              Descargar CSV
            </Link>
          ) : null}
          {canImport ? (
            <Link href="/gestion-ssjblue/ventas/importar" className="btn btn--ghost btn--sm">
              Importar CSV
            </Link>
          ) : null}
          <Link href="/gestion-ssjblue/ventas/nueva" className="btn btn--sm admin-toolbar-cta">
            <IconPlus className="icon--sm" />
            Registrar venta
          </Link>
        </div>
      </div>

      <SalesTable
        sales={filteredSales}
        totalSalesInRange={sales.length}
        statusColors={statusColors}
      />
    </>
  );
}
