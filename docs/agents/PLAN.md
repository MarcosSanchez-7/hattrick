# Plan vigente

## Estado completado

Las fases 1–8 están cerradas; CP21 es `f03d3a803fbe5563d2be5862aa751683a07059e7`. El historial de checkpoints verificable está en `CHECKPOINTS.md`. La Fase 9 decidió reactivar Vercel Pro y conservar Supabase Free, Vercel Blob y Upstash; Cloudflare R2 sigue aplazado. La Fase 10 realizó el respaldo/ensayo reportados y el despliegue de CP21. Estos últimos hechos externos se distinguen de la evidencia Git en `HANDOFF.md`.

La Fase 11C concluyó la auditoría local de referencias: las 511 referencias actuales a Supabase Storage tienen una correspondencia exacta por pathname en el inventario de Vercel Blob y disponen de las variantes requeridas. Esto no verifica identidad binaria ni autoriza ninguna escritura.

## Próximas fases, todas pendientes de autorización independiente

1. **11D.1 — identidad de contenido:** definir y ejecutar una comprobación acotada y segura de contenido/checksum. Hasta entonces, la equivalencia solo es por pathname y disponibilidad de variantes.
2. **11D.2 — respaldo actualizado y reversibilidad:** confirmar respaldo actual, alcance de rollback, criterios de parada y evidencia mínima antes de cualquier cambio de referencias.
3. **11D.3 — ensayo aislado:** probar recuperación, rollback e invalidaciones en un entorno aislado; no tocar producción.
4. **11E — recuperación productiva:** solo tras una autorización separada que defina lote, respaldo, verificación, rollback e invalidación. El `recovery-manifest` no concede autorización de escritura.
5. **11F — validación y monitoreo:** comprobar referencias, variantes, caché/métricas y consumo posterior con períodos comparables.
6. **7B.6 y deuda de Fase 8:** continúan diferidas. Cualquier análisis de rendimiento debe medir HTTP efectivo, SQL, filas/bytes y tiempo sobre el mismo dataset; no se infieren ahorros de facturación.

No ejecutar esta lista automáticamente. Cada fase requiere alcance, responsable, pruebas, autorización y decisión de commit independientes; ninguna autorización es transitiva entre fases ni entre agentes.
