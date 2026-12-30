/**
 * Convención de Next.js App Router -- Next la muestra sola (dentro de un
 * Suspense boundary automático) mientras el Server Component de page.tsx
 * sigue resolviendo sus datos (getSales x2 + getSetting), tanto en la carga
 * inicial de /gestion-ssjblue/ventas como en cada navegación GET que dispara
 * el formulario de filtros (DateRangeFilter). No es un estado "falso": es
 * el loading real de la ruta, no una animación decorativa aparte.
 */
export default function VentasLoading() {
  return (
    <div className="admin-skeleton" aria-hidden="true">
      <div className="admin-skeleton__block" style={{ width: 160, height: 20 }} />

      <div className="admin-page-head">
        <div className="admin-page-head__title">
          <div className="admin-skeleton__block" style={{ width: 44, height: 44, borderRadius: 12 }} />
          <div>
            <div className="admin-skeleton__block" style={{ width: 200, height: 24 }} />
            <div
              className="admin-skeleton__block"
              style={{ width: 320, height: 14, marginTop: 8 }}
            />
          </div>
        </div>
      </div>

      <div className="admin-kpi-row">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="admin-kpi-card">
            <div className="admin-skeleton__block" style={{ width: 40, height: 40, borderRadius: 10 }} />
            <div style={{ flex: 1 }}>
              <div className="admin-skeleton__block" style={{ width: 80, height: 12 }} />
              <div
                className="admin-skeleton__block"
                style={{ width: 90, height: 24, marginTop: 8 }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="admin-skeleton__block" style={{ width: "100%", height: 46, marginBottom: 24 }} />

      <div className="admin-card">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="admin-skeleton__row">
            <div className="admin-skeleton__block" style={{ width: 44, height: 44, borderRadius: 8 }} />
            <div className="admin-skeleton__block" style={{ width: "22%", height: 14 }} />
            <div className="admin-skeleton__block" style={{ width: "12%", height: 14 }} />
            <div className="admin-skeleton__block" style={{ width: "12%", height: 14 }} />
            <div className="admin-skeleton__block" style={{ width: "14%", height: 14 }} />
            <div className="admin-skeleton__block" style={{ width: "10%", height: 14 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
