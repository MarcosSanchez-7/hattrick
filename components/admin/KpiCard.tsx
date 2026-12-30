import type { ReactNode } from "react";

export type KpiDelta = { percent: number; isPositive: boolean } | null;

/**
 * Tarjeta de indicador reutilizable (Ventas diarias hoy, cualquier otro
 * panel con KPIs mañana). `delta` es null cuando el período anterior no
 * tiene datos para comparar (división por cero) -- en ese caso se muestra
 * `periodLabel` en su lugar en vez de inventar un porcentaje, ver
 * app/gestion-ssjblue/(protected)/ventas/page.tsx.
 */
export function KpiCard({
  icon,
  label,
  value,
  delta,
  periodLabel,
  tone = "default",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  delta: KpiDelta;
  periodLabel: string;
  tone?: "default" | "accent";
}) {
  return (
    <div className="admin-kpi-card" data-tone={tone}>
      <div className="admin-kpi-card__icon">{icon}</div>
      <div className="admin-kpi-card__body">
        <p className="admin-kpi-card__label">{label}</p>
        <div className="admin-kpi-card__value-row">
          <p className="admin-kpi-card__value">{value}</p>
          {delta ? (
            <span
              className="admin-kpi-card__delta"
              data-positive={delta.isPositive ? "true" : "false"}
            >
              {delta.isPositive ? "↗" : "↘"} {Math.abs(delta.percent).toFixed(0)}%
            </span>
          ) : null}
        </div>
        <p className="admin-kpi-card__period">
          {delta ? "vs. período anterior" : periodLabel}
        </p>
      </div>
    </div>
  );
}
