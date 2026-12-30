"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DELIVERY_STATUSES,
  PAYMENT_STATUSES,
  SALE_CHANNELS,
  SHIPPING_METHODS,
  lineProfit,
  lineTotal,
  type DeliveryStatus,
  type PaymentStatus,
  type Sale,
  type SaleChannel,
} from "@/lib/catalog";
import { readableTextColor } from "@/lib/color";
import { formatPrice } from "@/lib/format";
import { imageVariant } from "@/lib/image";
import type { SaleStatusColors } from "@/lib/settings";
import { Pagination } from "@/components/admin/Pagination";
import { RowActionsMenu, type RowAction } from "@/components/admin/RowActionsMenu";
import {
  IconBag,
  IconBox,
  IconCalendar,
  IconCheck,
  IconChevron,
  IconDocument,
  IconGlobe,
  IconHourglass,
  IconInstagram,
  IconWallet,
  IconWhatsapp,
  type IconProps,
} from "@/components/ui/Icons";
import { PARAGUAY_TZ } from "@/lib/timezone";

const channelLabel = (value: string) =>
  SALE_CHANNELS.find((c) => c.value === value)?.label ?? value;

const shippingMethodLabel = (value: string) =>
  SHIPPING_METHODS.find((m) => m.value === value)?.label ?? value;

const CHANNEL_ICONS: Record<SaleChannel, (props: IconProps) => React.ReactElement> = {
  store: IconBag,
  whatsapp: IconWhatsapp,
  instagram: IconInstagram,
  web: IconGlobe,
};

const PAYMENT_ICONS: Record<PaymentStatus, (props: IconProps) => React.ReactElement> = {
  pagado: IconCheck,
  pendiente: IconHourglass,
  senado: IconWallet,
};

const DELIVERY_ICONS: Record<DeliveryStatus, (props: IconProps) => React.ReactElement> = {
  entregado: IconCheck,
  pendiente: IconHourglass,
  preparando: IconBox,
  agendado: IconCalendar,
};

async function patchSale(saleId: string, body: Record<string, unknown>) {
  const res = await fetch(`/api/admin/sales/${saleId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? "No se pudo actualizar la venta.");
  }
}

/** Pastilla de estado de pago (color elegible en Generales -> Colores de
 * estados de venta) + monto señado editable, que solo tiene sentido cuando
 * el pago está "señado" -- ese número varía por venta, no hay un default.
 * El ícono delante del <select> es puramente visual (PAYMENT_ICONS) -- el
 * control real sigue siendo el <select> nativo, nunca se reemplazó. */
function SalePaymentStatusSelect({
  saleId,
  paymentStatus,
  depositAmount,
  colors,
  onChanged,
}: {
  saleId: string;
  paymentStatus: PaymentStatus;
  depositAmount: number | null;
  colors: SaleStatusColors["payment"];
  onChanged: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [amountOpen, setAmountOpen] = useState(false);
  const [amountDraft, setAmountDraft] = useState(depositAmount != null ? String(depositAmount) : "");
  const Icon = PAYMENT_ICONS[paymentStatus];

  const handleStatusChange = async (next: PaymentStatus) => {
    setPending(true);
    try {
      await patchSale(saleId, { paymentStatus: next });
      onChanged();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setPending(false);
    }
  };

  const commitAmount = async () => {
    const trimmed = amountDraft.trim();
    const next = trimmed === "" ? null : Number(trimmed);
    if (next != null && (!Number.isFinite(next) || next < 0)) {
      window.alert("El monto señado tiene que ser un número válido.");
      setAmountDraft(depositAmount != null ? String(depositAmount) : "");
      return;
    }
    setAmountOpen(false);
    if (next === (depositAmount ?? null)) return;
    setPending(true);
    try {
      await patchSale(saleId, { depositAmount: next });
      onChanged();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <span
        className="admin-status-pill"
        style={{
          background: colors[paymentStatus],
          color: readableTextColor(colors[paymentStatus]),
        }}
      >
        <Icon className="icon--sm" />
        <select
          className="admin-status-select"
          value={paymentStatus}
          disabled={pending}
          onChange={(e) => handleStatusChange(e.target.value as PaymentStatus)}
          aria-label="Estado de pago"
        >
          {PAYMENT_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </span>
      {paymentStatus === "senado" ? (
        amountOpen ? (
          <input
            type="number"
            min="0"
            step="1000"
            className="admin-variant-qty"
            style={{ width: 120, marginTop: 4 }}
            value={amountDraft}
            disabled={pending}
            autoFocus
            onChange={(e) => setAmountDraft(e.target.value)}
            onBlur={commitAmount}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            placeholder="Monto señado"
            aria-label="Monto señado"
          />
        ) : (
          <button
            type="button"
            className="inventory-stock-toggle"
            style={{ marginTop: 4, fontWeight: 400 }}
            onClick={() => setAmountOpen(true)}
          >
            {depositAmount != null ? formatPrice(depositAmount) : "Cargar monto"}
            <IconChevron className="icon--sm" />
          </button>
        )
      ) : null}
    </div>
  );
}

/** Pastilla de estado de entrega (color elegible en Generales -> Colores
 * de estados de venta). */
function SaleDeliveryStatusSelect({
  saleId,
  deliveryStatus,
  colors,
  onChanged,
}: {
  saleId: string;
  deliveryStatus: DeliveryStatus;
  colors: SaleStatusColors["delivery"];
  onChanged: () => void;
}) {
  const [pending, setPending] = useState(false);
  const Icon = DELIVERY_ICONS[deliveryStatus];

  const handleChange = async (next: DeliveryStatus) => {
    setPending(true);
    try {
      await patchSale(saleId, { deliveryStatus: next });
      onChanged();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setPending(false);
    }
  };

  return (
    <span
      className="admin-status-pill"
      style={{
        background: colors[deliveryStatus],
        color: readableTextColor(colors[deliveryStatus]),
      }}
    >
      <Icon className="icon--sm" />
      <select
        className="admin-status-select"
        value={deliveryStatus}
        disabled={pending}
        onChange={(e) => handleChange(e.target.value as DeliveryStatus)}
        aria-label="Estado de entrega"
      >
        {DELIVERY_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </span>
  );
}

const dateFormatter = new Intl.DateTimeFormat("es-PY", {
  timeZone: PARAGUAY_TZ,
  day: "2-digit",
  month: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("es-PY", {
  timeZone: PARAGUAY_TZ,
  hour: "2-digit",
  minute: "2-digit",
});

const PAGE_SIZE_DEFAULT = 10;

export function SalesTable({
  sales,
  totalSalesInRange,
  statusColors,
}: {
  /** Ya filtrada por canal/pago/entrega (ver page.tsx) -- esta tabla solo
   * pagina y muestra, no vuelve a filtrar por su cuenta. */
  sales: Sale[];
  /** Cantidad total de ventas del rango de fechas ANTES de canal/pago/
   * entrega -- distingue "no hay ventas en este rango" de "ninguna coincide
   * con los filtros elegidos" en el estado vacío. */
  totalSalesInRange: number;
  statusColors: SaleStatusColors;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_DEFAULT);

  const toggleExpanded = (itemId: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };

  // Los totales (y la paginación) se calculan siempre sobre TODAS las filas
  // ya filtradas, nunca sobre la página visible -- ver nota en Pagination.tsx.
  const rows = useMemo(
    () => sales.flatMap((sale) => sale.items.map((item) => ({ sale, item }))),
    [sales],
  );

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(
    () => rows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [rows, safePage, pageSize],
  );

  const handleDelete = async (sale: Sale) => {
    const aviso =
      sale.items.length > 1
        ? `Esta venta tiene ${sale.items.length} artículos: se eliminan todos juntos. Si descontaron stock, se repone automáticamente. ¿Eliminar?`
        : "¿Eliminar esta venta? Si descontó stock, se repone automáticamente.";
    if (!window.confirm(aviso)) return;
    setPendingId(sale.id);
    try {
      const res = await fetch(`/api/admin/sales/${sale.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "No se pudo eliminar la venta.");
      }
      router.refresh();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Error inesperado.");
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div className="admin-card">
      {totalSalesInRange === 0 ? (
        <div className="admin-empty">No hay ventas registradas en este rango de fechas.</div>
      ) : rows.length === 0 ? (
        <div className="admin-empty">Ninguna venta coincide con los filtros elegidos.</div>
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table admin-table--sales">
              <thead>
                <tr>
                  <th>Artículo</th>
                  <th>Fecha</th>
                  <th>Cant.</th>
                  <th>Precio compra</th>
                  <th>Precio venta</th>
                  <th>Ganancia</th>
                  <th>Canal</th>
                  <th>Pago</th>
                  <th>Entrega</th>
                  <th>Cliente</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map(({ sale, item }) => {
                  const deliveryBits = [
                    sale.customerPhone,
                    sale.destinationCity,
                    sale.shippingMethod === "otro" && sale.shippingMethodDetail
                      ? sale.shippingMethodDetail
                      : sale.shippingMethod
                        ? shippingMethodLabel(sale.shippingMethod)
                        : null,
                  ].filter(Boolean);
                  const isExpanded = expandedIds.has(item.id);
                  const profit = lineProfit(item);
                  const ChannelIcon = CHANNEL_ICONS[sale.channel];

                  const rowActions: RowAction[] = [
                    {
                      kind: "link",
                      key: "edit",
                      label: "Editar venta",
                      href: `/gestion-ssjblue/ventas/${sale.id}`,
                    },
                    {
                      kind: "button",
                      key: "delete",
                      label: "Eliminar venta",
                      destructive: true,
                      disabled: pendingId === sale.id,
                      onClick: () => handleDelete(sale),
                    },
                  ];

                  return (
                    <Fragment key={item.id}>
                      <tr data-expanded={isExpanded ? "true" : "false"}>
                        <td>
                          <button
                            type="button"
                            className="admin-table__row-toggle"
                            onClick={() => toggleExpanded(item.id)}
                            aria-label={isExpanded ? "Ocultar detalles" : "Ver detalles"}
                            aria-expanded={isExpanded}
                          >
                            <div className="row gap-2" style={{ alignItems: "center" }}>
                              <div className="admin-table__thumb">
                                {item.imageUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={imageVariant(item.imageUrl, "thumb")}
                                    alt={item.name}
                                    loading="lazy"
                                  />
                                ) : (
                                  <IconBox className="icon--sm" aria-hidden="true" />
                                )}
                              </div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{item.name}</div>
                                <div className="meta">
                                  Talla {item.size}
                                  {item.note ? ` · ${item.note}` : ""}
                                </div>
                              </div>
                              {sale.customerNote ? (
                                <span
                                  className="admin-table__note-flag"
                                  title={`Nota: ${sale.customerNote}`}
                                >
                                  <IconDocument className="icon--sm" />
                                </span>
                              ) : null}
                            </div>
                            <IconChevron className="icon--sm admin-table__row-chevron" />
                          </button>
                        </td>
                        <td className="meta" data-label="Fecha">
                          <div className="admin-table__date">
                            <span>{dateFormatter.format(new Date(sale.soldAt))}</span>
                            <span className="admin-table__time">
                              {timeFormatter.format(new Date(sale.soldAt))}
                            </span>
                          </div>
                        </td>
                        <td data-label="Cant.">{item.quantity}</td>
                        <td data-label="Precio compra" className="admin-table__num">
                          {formatPrice(item.costPrice)}
                        </td>
                        <td data-label="Precio venta" className="admin-table__num">
                          {formatPrice(item.unitPrice)}
                        </td>
                        <td
                          data-label="Ganancia"
                          className="admin-table__num"
                          style={{ color: profit < 0 ? "var(--sale)" : "var(--success)" }}
                        >
                          {formatPrice(profit)}
                        </td>
                        <td data-label="Canal">
                          <span className="admin-table__channel">
                            <ChannelIcon className="icon--sm" />
                            {channelLabel(sale.channel)}
                          </span>
                        </td>
                        <td data-label="Pago">
                          <SalePaymentStatusSelect
                            saleId={sale.id}
                            paymentStatus={sale.paymentStatus}
                            depositAmount={sale.depositAmount}
                            colors={statusColors.payment}
                            onChanged={() => router.refresh()}
                          />
                        </td>
                        <td data-label="Entrega">
                          <SaleDeliveryStatusSelect
                            saleId={sale.id}
                            deliveryStatus={sale.deliveryStatus}
                            colors={statusColors.delivery}
                            onChanged={() => router.refresh()}
                          />
                        </td>
                        <td data-label="Cliente">
                          {sale.customerName || deliveryBits.length > 0 ? (
                            <>
                              {sale.customerName ? (
                                sale.customerId ? (
                                  <Link
                                    href={`/gestion-ssjblue/clientes/${sale.customerId}`}
                                    className="link-underline"
                                  >
                                    {sale.customerName}
                                  </Link>
                                ) : (
                                  <div>{sale.customerName}</div>
                                )
                              ) : null}
                              {deliveryBits.length > 0 ? (
                                <div className="meta">{deliveryBits.join(" · ")}</div>
                              ) : null}
                            </>
                          ) : (
                            <span className="meta">—</span>
                          )}
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <RowActionsMenu actions={rowActions} label="Acciones de la venta" />
                          </div>
                        </td>
                      </tr>
                      {isExpanded ? (
                        <tr>
                          <td colSpan={11} className="admin-table__expand-panel">
                            <div className="row gap-4" style={{ flexWrap: "wrap" }}>
                              <div>
                                <span className="label">Vendedor</span>
                                <p className="meta">{sale.staffName || "—"}</p>
                              </div>
                              <div>
                                <span className="label">Nota</span>
                                <p className="meta">{sale.customerNote || "—"}</p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={safePage}
            pageSize={pageSize}
            totalItems={rows.length}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </>
      )}
    </div>
  );
}
