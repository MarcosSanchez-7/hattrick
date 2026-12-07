# Mediciones históricas reportadas

No verificadas independientemente en esta integración documental (son resultados de fases anteriores, citados tal cual se reportaron entonces). No sumar porcentajes entre fases ni extrapolar a factura de hosting.

## Observaciones posteriores al despliegue — reportadas por el propietario (2026-12-06)

No son una comparación A/B ni una factura definitiva: los períodos, el tráfico, la caché y las ventanas de medición no se normalizaron. Por eso no permiten atribuir porcentajes exactos de ahorro a CP21 ni a una sola medida.

| Plataforma | Métrica reportada | Valor |
|---|---|---:|
| Vercel | Fast Origin Transfer | 928 MB |
| Vercel | Fast Data Transfer | 323 MB |
| Vercel | ISR Writes / Reads | 20,7 K / 23,04 K |
| Vercel | Fluid CPU / invocaciones | 32 min / 33,82 K |
| Vercel | Cargos individuales mostrados | ~USD 0,71 en conjunto |
| Supabase | Cached Egress | 7,553 GB de 5 GB |
| Supabase | Uncached Egress | 2,28 GB de 5 GB |
| Supabase | Logs | 0,936 GB de 1 GB |
| Supabase | Storage / Database | ~313 MB / ~34 MB |

La Fase 11 aporta una hipótesis arquitectónica relevante para investigar el Cached Egress: la migración histórica de referencias a Supabase Storage. No demuestra causalidad ni cuantifica por sí sola la porción de egress atribuible a esas imágenes. El inventario y la reconciliación están resumidos en `HANDOFF.md`; los artefactos contienen datos productivos y permanecen fuera del repositorio.

- **RSC (fases tempranas):** hasta ~85% menos en determinadas rutas; el layout eliminó 26 llamadas `.from` repartidas en páginas que antes las pedían por separado.
- **ISR:** TTL anterior 60s; reducción teórica de regeneraciones 80–99.93% con los TTL nuevos (900/300/3600/86400s según ruta) — no es un ahorro facturable medido, es la reducción de la *frecuencia máxima* de regeneración.
- **Sitemap:** 8→4 consultas HTTP reales por regeneración; 0 en HIT. 34–83ms→5–11ms de latencia local en HIT. Categorías se seguían pidiendo duplicadas en la versión anterior; `lastModified` real solo en productos (vía `updated_at`).
- **Prefetch — tres métricas DISTINTAS, no intercambiables (Fase 6B, escenario de categoría):**
  - *Solicitudes de prefetch específicamente* (`rsc=1` + `next-router-prefetch=1`): desktop −87%, móvil −93%.
  - *Solicitudes HTTP totales* de la misma carga de página (prefetch + todo lo demás): desktop 142.8→34.5 promedio (−76%), móvil 122.5→25 (−80%).
  - *Bytes de prefetch transferidos*: −91% desktop, −95% móvil.
  Las tres cifras son reales (verificadas contra los datos crudos de esa fase durante esta auditoría), pero responden preguntas distintas — no deben combinarse como si fueran una sola reducción. Latencia de navegación: no concluyente en esa fase (muestra chica, variables de entorno no controladas).
- **7A — consultas HTTP reales a PostgREST durante `build:test`:** N=7: 286; N=50: 1422; N=147: 6810; N=300: 22110. De esas, las relaciones por lotes de 20 (variantes/parches/proveedores/stock por proveedor) representan 18360 de las 22110 a N=300. Patrón de crecimiento compatible con cuadrático (número de páginas × número de lotes, ambos crecen con N); no se confirmó un N+1 clásico por producto individual.
- **7A — prueba experimental de ISR:** prefetch sobre entrada vigente y sobre entrada realmente vencida: 0 consultas observadas en ambos casos (el prefetch no disparó regeneración en segundo plano en esa corrida). Navegación efectiva sobre entrada vencida: 41 consultas (regeneración real). Resultado de una corrida acotada — no generalizar sin repetir el experimento.
- **7B.3 — ficha de producto (B1: proyección ligera de candidatos + hidratación exclusiva de los seleccionados), medido y reconciliado en 7B.3-R tras un hallazgo de la auditoría 7B.3-C de Codex** (metodología: `pg_stat_statements` reset+medir por ventana aislada, Supabase local, bundler Webpack para `build:test`, datasets sintéticos vía `scripts/.../gen-dataset.sh`, restaurados al seed de 7 productos al final):
  - **Corrección de un error de aritmética propio:** el informe original de 7B.3-B citó "61→9 (−85%)" y, por separado, "13 solicitudes totales", sin un desglose que permitiera reconciliar ambas cifras entre sí. Origen del error: el candidato reemplaza la ÚNICA consulta de catálogo completo del baseline por TRES consultas separadas a `products` (producto propio por slug, candidatos livianos, hidratación de los seleccionados por id) — el "9" solo contó UNA de esas tres contra el producto, subestimando el total real. Reconciliado abajo con denominadores explícitos y consistentes.
  - **Costo real de UNA regeneración ISR de una ficha, producto+4 tablas de relación (sin `categories`/`tags`, mismo denominador en ambos lados):** observaciones históricas: baseline N=7: **5**; N=50: 13; N=147: 33; N=300: **61**. Candidato: N=7: **7**; N=300: **11**. La reducción medida de referencia es 61→11 = **81,97%**. El informe original "61→9 (85%)" era erróneo porque omitió dos de las tres consultas nuevas a `products` (propio por slug, candidatos livianos e hidratación por id).
  - **Por qué no se afirma una constante universal:** el código sí permite que el candidato varíe: `getProductsByIds()` no consulta ni hidrata cuando no hay seleccionados, y `hydrateProductRows()` omite `product_variants` si ninguna fila tiene `stock_mode="propio"` ni `internal_control`; los fetchers de relaciones devuelven sin HTTP ante listas vacías. Por eso 11 es el límite derivado para una ficha con relacionados seleccionados y las cuatro relaciones ejecutadas en ambas hidrataciones, no un valor demostrado para todos los datasets. No se conservó el desglose crudo por tabla de la corrida N=7, de modo que no se puede atribuir responsablemente su 7 a una de esas condiciones sin una medición nueva; se preserva como observación histórica, no como fórmula. Tampoco se afirma un cruce N=40/41 sin esa evidencia.
  - **Mismo costo, sumando `categories`+`tags` (1 cada una en ambos lados, ya memoizadas por request):** observación N=300: baseline = 63; candidato = 13; reducción = **79,37%**. Ninguna de las dos cifras ("61/9", "85%") del informe original de 7B.3-B sobrevive la reconciliación tal como estaba escrita.
  - **Catálogos chicos:** la observación N=7 (5→7) implica un incremento de **40%** en ese dataset. Es evidencia suficiente para no presentar B1 como estrictamente mejor en catálogos chicos, pero no para fijar un umbral general sin volver a medir.
  - **Memoización de `generateMetadata`+body confirmada por medición** (no solo por documentación de Next.js): la consulta por slug se ejecuta exactamente 1 vez por regeneración, en baseline y en candidato, en los 4 datasets.
  - **Candidatos: filas y bytes reales (HTTP directo a PostgREST local, no `pg_stat_statements.rows` ni `pg_column_size`):** proyección liviana (`id,slug,category,tags,created_at`, solo visibles) — N=7: **6 filas / 904 bytes**; N=300 (sintético): **299 filas / 42 025 bytes**. `Content-Length` idéntico con y sin `--compressed` y sin header `content-encoding` — este entorno local no comprime; en producción con compresión HTTP el tamaño de transferencia real sería menor, no medido acá. Consulta por slug (producto propio, columnas completas): 1 fila / 560 bytes. Hidratación por id (1 relacionado): 1 fila / 548 bytes (escala ~linealmente hasta 4).
  - **Build completo — el candidato es MÁS LENTO y con MÁS solicitudes, con variación real entre corridas (2 builds limpios por variante, N=300, Webpack, 7 workers de generación estática reportados por Next en ambas variantes):**
    | Variante | Build | Tiempo | `products` (todas las formas) | `product_variants` | `product_patches` | `product_suppliers` | `product_supplier_sizes` |
    |---|---|---|---|---|---|---|---|
    | Baseline | #1 | 68s | 8 | 108 | 112 | 68 | 100 |
    | Baseline | #2 | 61s | 7 | 60 | 61 | 75 | 75 |
    | Candidato | #1 | 63s | 326 (298 propio + 19 relacionados + 4 candidatos + sitemap) | 332 | 334 | 335 | 339 |
    | Candidato | #2 | 66s | 325 (298 + 19 + 3 + sitemap) | 330 | 331 | 331 | 335 |
    Baseline varía considerablemente entre corridas (60→112 en `product_patches`); candidato es más estable (330↔339) pero bastante mayor en todas las tablas. Tiempos de build: dentro del mismo orden de magnitud en ambas variantes (61–68s), sin una diferencia consistente y grande en estas dos corridas puntuales — la cifra "58s→73s" de 7B.3-B no se reprodujo igual en esta repetición (68/61 baseline vs 63/66 candidato), así que se reporta como variación de corrida, no como un incremento confirmado de un número fijo.
  - **Hipótesis (no causa confirmada) sobre por qué el baseline emite menos solicitudes de `products` en build:** Next.js reporta explícitamente "Generating static pages using 7 workers" en ambas variantes. El baseline pide la MISMA consulta (catálogo completo, sin parámetro) desde cada una de las ~353 páginas generadas; si el mecanismo de `fetch` "auto no cache" de Next (que, según su documentación, hace *fetch once during `next build`*) opera con alcance por proceso-worker en vez de global, un máximo de ~7-8 fetches "frescos" (uno por worker) explicaría el patrón observado (3→5→7→8 en N=7/50/147/300). El candidato pide una URL/consulta DISTINTA por página (por slug, por ids) — esas no pueden deduplicarse entre sí sin importar el mecanismo, así que el conteo se acerca a N real. Esto es consistente con la evidencia (conteo de workers, documentación de Next, conteos medidos) pero no se instrumentó el código interno de Next para confirmarlo como causa única — se distingue explícitamente de la memoización por request de React `cache()` (que es otro mecanismo, ya confirmado por separado arriba, y que sigue aplicando normalmente en runtime).
  - **B2 evaluado y descartado:** la proyección de candidatos ya cuesta 1 sola solicitud en B1 (constante); B2 solo reduciría su tamaño (42 KB en N=300 sintético), no la cantidad, a cambio de reimplementar la selección de `relatedTo()` en SQL (riesgo de divergencia). No implementado.
  - **Pendiente para 7C (explícitamente fuera de alcance de 7B.3):** comparación de tamaño de HTML/RSC, bytes totales de build, latencia de regeneración ISR con repeticiones, tasa de respuestas `HIT`, benchmark acumulado de todas las fases.
- **7B.5-B — lector público de listados (`getPublicCatalogProducts()`, contrato `SharedCatalogProduct`, sin `product_patches`/`product_suppliers`/`product_supplier_sizes`):** metodología: `pg_stat_statements` reset+medir, Supabase local, bundler Webpack, baseline medido revirtiendo temporalmente los 20 archivos de código vía `git stash` (nunca comiteado) y restaurado íntegro antes de continuar. Datasets: seed de 7 productos y un dataset sintético de 150 (143 extra vía `generate_series`, nunca en `seed.sql`), mismos datos para baseline y candidato, restaurados al seed al finalizar.
  - **Ejecuciones SQL observadas mediante `pg_stat_statements` en una ventana aislada de UNA de las 6 rutas migradas (home, categoría, novedades, ofertas, /buscar, /favoritos — idénticas según el informe, medidas por separado):** no son solicitudes HTTP instrumentadas directamente a PostgREST.
    | N | Baseline (`products` + 4 relaciones + `categories`+`tags`) | Candidato (`products` + `product_variants` + `categories`+`tags`) |
    |---|---|---|
    | 7   | 1+1+1+1+1 + 1+1 = **7** | 1+1 + 1+1 = **4** |
    | 150 | 1+8+8+8+8 + 1+1 = **35** | 1+8 + 1+1 = **11** |
    `product_patches`/`product_suppliers`/`product_supplier_sizes`: **0 ejecuciones SQL** en el candidato en las 6 rutas, en ambos datasets — confirmado por su ausencia total en `pg_stat_statements` (no solo ausencia de nombres de tabla en el HTML, que es una comprobación distinta, hecha por separado en las pruebas de integración). Reducción de ejecuciones SQL: N=7 → 42,9%; N=150 → 68,6%. No se conserva `24→0` como métrica independiente porque la evidencia disponible no la respalda; el hecho verificable son las tres relaciones eliminadas en cero.
  - **Filas y bytes de la consulta principal de `products`, medidos por HTTP directo a PostgREST local (no `pg_stat_statements.rows` ni `pg_column_size`):** N=7: baseline 6 filas/3 386 bytes (23 columnas) → candidato 6 filas/2 299 bytes (16 columnas); N=150: baseline 149 filas/**86 133 bytes** → candidato 149 filas/**54 873 bytes**. Son cuerpos JSON decodificados de esa consulta principal únicamente; mismas filas en ambos lados (mismo criterio de visibilidad, sin cambio) — la reducción de bytes es exclusivamente de columnas (`description`, `rating`, `is_customizable`, `cost_price`, `wholesale_price`, `internal_control`, `is_visible` fuera de esta proyección). JSON sin comprimir (mismo entorno sin `content-encoding`, confirmado igual que en 7B.3/7B.4).
  - **Build completo (una sola corrida por variante, N=150):** baseline 81s, candidato 69s. Es una observación única, sin evidencia estadísticamente reproducible de mejora; N=7 no se midió con cronómetro separado (el dato de referencia es el costo por regeneración de arriba, no el build agregado, por el mismo motivo documentado en 7B.3-R: el build se beneficia de una deduplicación propia de Next en vez de reflejar el costo real por página).
  - **Equivalencia funcional confirmada por HTTP real, no solo inferida del código:** mismo conjunto y orden de productos en categoría/novedades/ofertas entre baseline y candidato (slugs idénticos, mismo orden, misma categoría-árbol); badge "Agotado" presente exactamente para el producto agotado; producto con categoría de ancestro oculto ausente en ambos. `npx tsc --noEmit` confirmó que ningún algoritmo de `lib/catalog.ts` (`newArrivals`/`bestSellers`/`byCategoryTree`/`onSaleProducts`/`searchProducts`, todos genéricos sobre `ProductLike`) necesitó cambios: `SharedCatalogProduct` ya satisfacía esa forma mínima.
  - **No se afirma ahorro monetario ni un umbral de catálogo general** -- los dos datasets (7 y 150) son los únicos medidos en esta fase.
- **7B.1 — antes/después de memoizar `getSetting()` por clave:** consultas totales de build 286→283, 6810→6807, 22110→22107 (constante −3, no escala con N). Consultas a `site_settings`: 136→133, 1116→1113, 2187→2184. Ruta `/mayorista`: 6→4 consultas de settings por regeneración; `/` (inicio): 11→10. A N=7: bytes de consulta 394919→394602, filas 856→853. Sin mejora de tiempo de build estadísticamente significativa medida. La memoización lee la fila cruda por clave y aplica el fallback fuera del caché; un error transitorio de Supabase queda "fijado" (se reutiliza el resultado de fallback) para el resto de ese mismo render. No se implementó agrupación (`.in("key", keys)`) — se evaluó y se descartó por conflicto con la deduplicación cruzada ya lograda (ver `docs/agents/REPORT-7B1.md`).
- **7B.4-B — hidratación de ficha/relacionado, medición acotada A/B:** checkpoint 17 vs. candidato sin commit, Supabase local, mismo seed de 7 productos, HTTP directo real a PostgREST con `accept-encoding: identity`. Los bytes son cuerpos JSON decodificados; este stack no devolvió `content-encoding`, por lo que no se midió transferencia comprimida. Para la ficha propia `p-test-visible` y su único relacionado efectivo (`p-test-agotado`), las solicitudes que cambian de esta hidratación fueron **10 / 2 508 bytes / 13 filas JSON** en el baseline y **6 / 1 517 bytes / 7 filas JSON** en el candidato: cuatro solicitudes y 991 bytes menos en esa ventana. La diferencia medida proviene de no pedir `product_suppliers` ni `product_supplier_sizes` para ficha ni relacionado y de proyecciones más angostas; no incluye `categories` ni la selección liviana de candidatos, que no cambian en esta fase.
  - Ficha ajena `p-test-sin-variantes`: baseline **4 / 590 bytes / 1 fila**; candidato **2 / 520 bytes / 1 fila**. No hay consulta de variantes en ninguno porque no usa control interno.
  - Fixture temporal ampliado `importado + internalControl + 2 variantes + 2 proveedores + 1 parche`: baseline **5 / 1 490 bytes / 8 filas**; candidato **2 / 679 bytes / 2 filas**. El fixture se validó también por HTTP público y se eliminó en `finally`; el reset final restauró el seed.
  - Columnas de `products` eliminadas de estas consultas públicas: `cost_price`, `wholesale_price`, `internal_control`. La relación de parches ya no pide `category`; aún lee `is_visible` y `stock_on_hand` en servidor para derivar `isAvailable`, pero esos valores no cruzan el contrato React Flight. Las relaciones de proveedores no se consultan en el candidato. No se extrapolan estos bytes a facturación ni a todos los listados.
  - HTML que contiene RSC, medido con `accept-encoding: identity` sobre builds Turbopack seriales: ficha propia **48 934→48 903 bytes**; ficha ajena **39 438→39 437 bytes**. Es una sola observación por ruta, suficiente para registrar que la reducción de PostgREST no se traduce linealmente a HTML y no para declarar un porcentaje general.

## 7C-B — comparación acumulada checkpoint 12 vs checkpoint 19

Mediciones NUEVAS de esta fase, separadas de todas las anteriores — no sumar sus porcentajes con los de 7B.1/7B.3/7B.4/7B.5 arriba (son checkpoints distintos, denominadores distintos). CP12 = `3c7db7030d0ca53805b241d29c153944ce174f6e` (baseline, previo a todo 7B). CP19 = `5a5b346b52a8c900581a6c76949573be9628f295` (HEAD actual). Mide el impacto ACUMULADO de 7B completo, no una sola optimización ni todas las optimizaciones históricas del proyecto. Sin estimación monetaria en ningún punto de esta sección.

**Aislamiento:** dos copias independientes vía `git archive` en `C:\hattrick-7c-cp12` / `C:\hattrick-7c-cp19` (nunca `git checkout`/stash/worktree en el árbol principal), cada una con su propio `node_modules` (24 477 archivos, verificado idéntico por conteo), su propio `.env.test.local` generado localmente (`SUPABASE_TEST_ENV=local` confirmado) y una instrumentación temporal idéntica en `lib/supabase/server.ts` de cada copia. El wrapper contó **invocaciones/intentos de `fetch` a endpoints PostgREST por tabla**, sin registrar headers ni credenciales; no permite por sí solo afirmar solicitudes de red efectivas porque su posición relativa a la caché de Next no quedó preservada. Ambas copias comparten el mismo Supabase local (un solo dataset activo por ronda, nunca dos ejecuciones simultáneas). Bundler confirmado por log en ambas copias: **Turbopack** (`▲ Next.js 16.4.6 (Turbopack)`) — ninguna comparación cruza bundlers.

**Hallazgo metodológico (corrección aplicada a mitad de fase, documentado por transparencia):** `HATTRICK_7C_HTTP_LOG` pasada por entorno de shell nunca llegaba al proceso de build — `lib/test-env-loader.ts` descarta toda variable del proceso padre fuera de un allowlist reducido antes de construir el entorno aislado (medida de seguridad preexistente, no un bug). Solución: la variable se agregó como línea dentro de cada `.env.test.local` (archivo temporal de cada copia, nunca el repositorio principal). Además, el `fetch-cache` de Next persiste en disco entre invocaciones repetidas de `build:test` sobre el mismo `distDir` — confirmado observando archivos de caché con timestamps de dos builds distintos. A partir de ese hallazgo, todo build "oficial" de esta sección se corrió con `.next-test` eliminado antes de cada ejecución; el piloto inicial N=7 y la primera ronda N=50 corridos ANTES de esa corrección quedan descartados como mediciones de ejecuciones SQL independientes (se reemplazaron por las cifras limpias de abajo). El conteo de invocaciones del wrapper del piloto conserva su propio log limpio, pero sigue siendo un conteo de intentos, no una medición de red efectiva.

**Dataset sintético:** generado con un script temporal fuera del repositorio (`generate_series`, nunca modifica `seed.sql`), cubriendo explícitamente productos propios/ajenos/importados, agotados (`sold_out`/`stock_on_hand=0`), ofertas (`compare_at`), novedades (`is_new`), una categoría oculta y una categoría visible con ancestro oculto. Distribución verificada en N=300 (antes de restaurar): propio 104, ajeno 98, importado 98, ocultos 27, ofertas 59, novedades 42, con `sold_out` 22, bajo categoría oculta 74, bajo ancestro oculto 1 (fixture fija, no escala con N). Equivalencia CP12↔CP19 verificada por **hash MD5 determinista** (agregado ordenado de `products`+`product_variants`+`product_patches`+`product_suppliers`+`product_supplier_sizes`+`categories`, no solo conteos) antes de cada build de cada checkpoint en cada ronda de N — coincidió exactamente en las cuatro rondas (N=7/50/147/300).

### Build — invocaciones/intentos de `fetch` a PostgREST observados por wrapper (por tabla)

| N (total catálogo) | CP12 total | CP19 total | Reducción (denominador CP12) |
|---|---|---|---|
| 7   | 286   | 252  | 11,9% |
| 50  | 911   | 751  | 17,6% |
| 147 | 3 595 | 1 839 | 48,8% |
| 300 | 10 561 | 3 554 | **66,3%** |

N=300 por tabla — CP12: `product_patches` 2 354, `product_suppliers` 2 354, `product_supplier_sizes` 2 354, `site_settings` 1 540, `product_variants` 856, `categories` 445, `pages` 230, `products` 215, `tags` 213. CP19: `site_settings` 1 537, `products` 625, `product_patches` 410, `product_variants` 307, `categories` 232, `pages` 230, `tags` 213 — **CP19 no consulta `product_suppliers`/`product_supplier_sizes` en absoluto durante el build público** (consistente con la separación de hidratación pública de 7B.4/7B.5). Reproducibilidad confirmada: CP12 dio exactamente 10 561 en dos builds limpios independientes (rep1 y rep3); CP19 dio exactamente 3 554 en sus dos builds limpios (rep1 y rep3) — determinista para un dataset fijo, sin aleatoriedad entre corridas.

**Triplicado N=300 — limitación de medición:** la repetición 2 de ambos checkpoints tiene su archivo de log del wrapper contaminado (no se limpió entre reps 1 y 2, quedó acumulado) — se descarta esa cifra en vez de reportarla como independiente. La duración de CP19 rep2 tampoco se capturó de forma fiable (el proceso excedió el límite de espera de la herramienta y terminó en segundo plano) — **no disponible**. Build limpio, exit 0, confirmado por los tres intentos en ambos checkpoints; solo el conteo/tiempo independiente de esa repetición puntual falta.

### Build — tiempo de pared (segundos, mismo proceso, Turbopack, `.next-test` eliminado antes de cada corrida)

| N | CP12 | CP19 |
|---|---|---|
| 7   | 47 | 47 |
| 50  | 53 | 65 |
| 147 | 52 | 58 |
| 300 | 55, 71, 62 | 53, no disponible (rep2), 61 |

Sin ganador consistente: CP12 fue igual o más rápido en varias corridas pese a registrar 3-30× más invocaciones del wrapper. La divergencia frente a `pg_stat_statements` muestra que ambas métricas observan capas distintas; no identifica por sí sola el recorrido exacto de caché ni el tráfico efectivo. **No se afirma que un checkpoint construya más rápido que el otro** — la muestra es demasiado chica para significancia estadística, tal como exige el protocolo.

### Build — ejecuciones SQL reales (`pg_stat_statements`, una muestra aislada por checkpoint y N, reset inmediatamente antes de cada muestra)

| N | Tabla | CP12 | CP19 |
|---|---|---|---|
| 7   | products | 4 | 13 |
| 7   | tags | 8 | 16 |
| 7   | product_patches | 3 | 5 |
| 7   | **total** | **50** | **63** |
| 50  | products | 5 | 54 |
| 50  | tags | 10 | 61 |
| 50  | product_patches | 4 | 50 |
| 50  | **total** | **64** | **220** |
| 147 | products | 8 | 124 |
| 147 | tags | 16 | 130 |
| 147 | product_patches | 16 | 125 |
| 147 | **total** | **155** | **486** |
| 300 | products | 9 | 363 |
| 300 | tags | 18 | 387 |
| 300 | product_patches | 57 | 363 |
| 300 | **total (sin suppliers en CP19, no aplica)** | **312** | **1 403** |

**Patrón observado en las cuatro escalas:** las ejecuciones SQL de `products`/`tags`/`product_patches` en CP12 crecen muy poco con N (4→5→8→9 en `products`), mientras que en CP19 crecen de forma aproximadamente lineal con N (13→54→124→363). Es compatible con la hipótesis de que CP12 reutiliza consultas de catálogo idénticas durante el build, mientras que la arquitectura específica-por-ficha de CP19 (7B.3) usa consultas parametrizadas por `slug` o IDs que no se pueden reutilizar del mismo modo. Es una explicación plausible, **no una causa confirmada**: no se preservó instrumentación interna de Next ni el punto exacto del wrapper respecto de su caché. La tabla prueba conteos de ejecuciones SQL observadas, no tráfico de red efectivo ni coste SQL: no se midieron suficientemente tiempo SQL acumulado, filas procesadas/devueltas, planes, I/O o bytes JSON CP12↔CP19. **Muestra única por celda** (no triplicada, por límite de tiempo de la fase) — no se afirma significancia estadística sobre esta tabla, solo el patrón direccional.

### Runtime — cuerpos HTML con RSC embebido (`next start`, bytes recibidos por curl, dos solicitudes por ruta)

| Ruta | N=7 CP12 | N=7 CP19 | N=300 CP12 | N=300 CP19 | Reducción N=300 (denominador CP12) |
|---|---|---|---|---|---|
| home (`/`) | 85 704 | 84 881 | 253 829 | 209 372 | 17,5% |
| categoría | 39 578 | 39 066 | 536 283 | 506 073 | 5,6% |
| ficha | 48 848 | 48 905 | 70 729 | 70 796 | −0,1% (CP19 levemente mayor) |
| novedades | 32 450 | 32 318 | 138 086 | 131 734 | 4,6% |
| ofertas | 33 338 | 33 202 | 186 633 | 177 582 | 4,8% |
| /buscar | 46 271 | 45 448 | 792 429 | 747 150 | 5,7% |
| /favoritos | 30 676 | 29 853 | 181 371 | 136 092 | **25,0%** |
| /carrito | 28 375 | 28 375 | 28 606 | 28 606 | 0% (idéntico, no depende del catálogo) |
| sitemap.xml | 3 309 | 3 309 | 38 914 | 38 914 | 0% (idéntico, ver auditoría de parches 7B.4) |

La reducción de bytes de estos cuerpos crece con N en casi todas las rutas de catálogo — consistente con que el ahorro de 7B.5-B (columnas públicas más angostas) se acumula por fila, mientras que a N=7 el ahorro absoluto es pequeño. La ficha de producto es la excepción esperada: su contrato público (`PublicPatch.isAvailable`) es un campo booleano que sustituye a dos campos crudos (`stock`,`category`) de tamaño similar — diferencia neta despreciable, confirmado también por diff byte a byte del HTML estático (`producto/test-camiseta-visible.html`): única diferencia real es `"stock":50,"category":null` (CP12) vs `"isAvailable":true` (CP19) en un parche embebido, resto idéntico. No son bytes de RSC independiente ni una medición de transferencia comprimida: no se conservó `Content-Encoding` ni el desglose de los dos cuerpos por ruta.

**Caché (`x-nextjs-cache`) — hallazgo no explicado, reportado tal cual:** a N=7, ambos checkpoints mostraron `HIT` en la PRIMERA solicitud real tras `next start` (sin `MISS` previo observado) en las 5 rutas con revalidación. A N=300, CP19 mostró `MISS→HIT` en esas mismas 5 rutas (home/categoría/ficha/novedades/ofertas) mientras que CP12 mostró `HIT` en la primera solicitud también a N=300. La causa no fue instrumentada (podría ser orden de generación estática, tamaño de página, o timing del primer `curl` relativo al arranque del servidor) — se reporta como observación cruda, no como atribución a una fase.

### Pruebas de integración existentes, reejecutadas sin modificar (reutilizadas para medir, no reescritas)

- `tests/integration/run-scenarios.mjs` (N=7): **CP12 22/22**, **CP19 32/32** — CP19 tiene 10 escenarios adicionales que no existen en CP12 (contrato público sin `costPrice`/`wholesalePrice`/proveedores/`stockMode`, equivalencia real de relacionados, exclusión por ancestro oculto en listados, metadata sincronizada) porque esos contratos no existían aún en el checkpoint 12 — no es una regresión de CP12, es la prueba de que las garantías añadidas por 7B.3/7B.4/7B.5 funcionan en CP19. Incluye el escenario de "invalidación administrativa": cambio de precio real vía API admin autenticada, cache `antes=HIT`→`después=MISS`, escritura ~220ms, lectura posterior ~100-140ms, ambos muy por debajo del TTL de 60s de esa ruta — confirmado en ambos checkpoints.
- `tests/integration/run-sitemap.mjs` (N=300): **7/7 en ambos**. Confirma de nuevo (ya documentado en 7B.4) que una escritura administrativa real NO invalida `/sitemap.xml` bajo demanda (solo TTL de 3600s o build nuevo) — comportamiento idéntico en CP12 y CP19, no es una regresión introducida por 7B.
- `tests/integration/run-cart-search-cache.mjs` (N=300): **6/6 en ambos** — carrito/buscador/favoritos reflejan cambios de precio/ocultamiento de inmediato (política propia independiente del TTL de ISR) en ambos checkpoints.
- `tests/integration/run-prefetch-policy.mjs` (N=147, desktop + móvil dentro de la misma suite vía Playwright): **18/18 en ambos**. Sin diferencia de política de prefetch entre CP12 y CP19 — esperado, porque CP12 ES el commit que introdujo la reducción de prefetch (checkpoint 12 = `perf(navigation): reduce automatic prefetch in product cards and footer`); esta comparación confirma que esa política se preservó sin regresión en todo el rango 7B, no que exista una mejora adicional en ese tramo.

### Limitaciones y resultados no disponibles

- Ejecuciones SQL: una sola muestra por celda (checkpoint × N), no triplicada — no se afirma significancia estadística sobre esa tabla específica, solo el patrón direccional.
- Duración de build de CP19 N=300 repetición 2: **no disponible** (timeout de la herramienta, el proceso completó en segundo plano sin que se capturara su tiempo de pared de forma fiable).
- Conteo de invocaciones del wrapper de la repetición 2 (ambos checkpoints, N=300): **no disponible** (log no limpiado entre repeticiones, descartado en vez de reportado como contaminado).
- ISR vía expiración natural de TTL (esperar 15m/1h/1d reales) no se ejecutó — inviable en el tiempo de la fase. En su lugar se usó la invalidación bajo demanda real (mutación admin autenticada + lectura pública inmediata), que es el mecanismo que correlaciona mutación+DB+primera lectura+contenido exigido por el protocolo; no mide específicamente la regeneración por vencimiento de TTL puro.
- Prefetch: medido solo a N=147 (según el protocolo); no se repitió a N=7/300.
- No se observó un estado `STALE` ni ISR por expiración natural; las cabeceras `x-nextjs-cache` solo aportan las observaciones HIT/MISS documentadas arriba.
- El wrapper temporal no quedó preservado: no es posible demostrar ahora que interceptara después de la caché de Next, su cobertura de todos los workers ni solicitudes de red efectivas.
- No hay medidas comparables CP12↔CP19 de tiempo SQL acumulado, filas, I/O, planes ni bytes JSON; el número de ejecuciones SQL no es un sustituto de coste.
- Los bytes runtime son cuerpos HTML con RSC embebido; no cuantifican Flight/RSC separado ni transferencia comprimida.
- Sin estimación de ahorro monetario ni de facturación de hosting en ningún punto de esta sección.

## Protocolo para futuras mediciones

Registrar siempre: commit/checkpoint, dataset sintético usado y filas por tabla, entorno (local/worktree), estado de caché, número de repeticiones, si la medición es de build o de runtime, HTTP efectivamente ejecutado (no construcción de query builder), filas, bytes, tiempos, errores encontrados y limitaciones del experimento — sin incluir secretos. Separar siempre estimación de medición real, y nunca mezclar métricas distintas (solicitudes vs. bytes vs. filas vs. latencia) bajo un solo porcentaje sin aclarar cuál es cuál.
