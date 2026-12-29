import type { NextConfig } from "next";

/**
 * Dominios externos realmente usados por el sitio (relevados leyendo el
 * código, no adivinados) — cualquier CSP más angosta rompería alguno de
 * estos:
 * - Vercel Blob: fotos de producto/categoría/parches/branding.
 * - OpenStreetMap (tile.*): tiles del mapa de clientes/ubicación de entrega.
 * - Nominatim: búsqueda de zona/barrio dentro del selector de ubicación.
 * - unpkg.com: íconos por defecto de Leaflet (ver components/admin/leafletIcons.ts).
 * - Google Fonts: NO hace falta (tipografía Inter self-hosted vía
 *   next/font/google en app/layout.tsx, sin fetch a fonts.googleapis.com ni
 *   fonts.gstatic.com en ninguna visita).
 * - img-src queda abierto a "https:" en general (no solo a Vercel Blob):
 *   ImageUploader.tsx permite pegar una URL externa a mano en vez de subir
 *   el archivo (ya usado en producción, ej. una imagen del Hero servida
 *   desde i.pinimg.com) — angostarlo a un listado fijo de dominios
 *   rompería cualquier imagen cargada así.
 * - Vercel Analytics (@vercel/analytics/next) sirve su script y manda sus
 *   eventos por /_vercel/insights/* en el propio dominio — no necesita
 *   entrada aparte, ya cubierto por 'self'. Vercel Speed Insights
 *   (@vercel/speed-insights/next) usa el mismo patrón same-origin bajo
 *   /_vercel/speed-insights/*, también cubierto por 'self'.
 * - Meta Pixel (components/analytics/MetaPixel.tsx): fbevents.js se carga
 *   desde connect.facebook.net (script-src) y manda sus eventos a
 *   www.facebook.com/tr (connect-src). El <img> de respaldo en <noscript>
 *   ya entra por el img-src "https:" de más abajo, sin necesidad de
 *   agregar nada ahí.
 *
 * script-src necesita 'unsafe-inline' ACÁ (storefront público): Next.js App
 * Router hidrata la página con sus propios <script> inline
 * (self.__next_f.push(...), el streaming de RSC) — sin 'unsafe-inline' el
 * navegador los bloquea, React nunca hidrata, y la página queda visualmente
 * igual pero sin reaccionar a ningún click ni tocar nada. La alternativa
 * correcta es CSP por nonce (Next.js lo soporta nativo), pero exige
 * rendering dinámico en cada página que lo use — por eso el panel de admin
 * (/gestion-ssjblue/**, /api/admin/**, ya 100% dinámico, con sesión de por
 * medio) tiene su propia CSP por nonce en proxy.ts, mientras que el
 * storefront se queda con 'unsafe-inline' acá: pasarlo a nonce apagaría el
 * ISR de home/fichas de producto/categorías (todas con `revalidate`),
 * cacheadas hoy en el borde de Vercel — un costo real de performance que no
 * se justifica sin un XSS conocido que explotar (no hay ninguno, ver
 * SECURITY_AUDIT.md). Ver headers() más abajo: esta CSP se aplica a todo
 * excepto /gestion-ssjblue y /api/admin, que usan la de proxy.ts.
 *
 * connect-src necesita vercel.com Y el host de storage de Vercel Blob:
 * ImageUploader sube el archivo ORIGINAL directo desde el navegador a
 * Vercel Blob (@vercel/blob/client, ver components/admin/ImageUploader.tsx)
 * para no chocar con el límite de tamaño de las funciones serverless. El
 * PUT real de los bytes pasa por requestApi() -> getApiUrl(), que apunta a
 * "https://vercel.com/api/blob" por defecto (confirmado leyendo
 * node_modules/@vercel/blob/dist/chunk-*.js — no directo al host de
 * storage, esa suposición inicial estaba mal y dejó la subida rota una
 * primera vez). El host {storeId}.public.blob.vercel-storage.com se deja
 * igual por las dudas (además de servir las imágenes ya subidas, vía
 * img-src). Sin vercel.com en connect-src, la subida queda bloqueada por la
 * CSP y el uploader se queda "subiendo" para siempre sin mostrar error (el
 * fetch nunca sale, pero nada en el código distingue ese rechazo de una
 * subida lenta).
 *
 * Migración a Cloudflare R2 (Vercel Blob quedó bloqueado por exceder su
 * cuota gratuita): ImageUploader ahora sube el original directo a R2 vía una
 * URL firmada (PUT a https://{accountId}.r2.cloudflarestorage.com), de ahí
 * el host *.r2.cloudflarestorage.com agregado abajo. Los hosts de Blob se
 * dejan igual mientras existan imágenes viejas sin migrar (ver lib/image.ts).
 */
const isDev = process.env.NODE_ENV === "development";

const CSP = [
  "default-src 'self'",
  // 'unsafe-eval' solo en dev: lo necesita el refresh/HMR de Next.js.
  `script-src 'self' 'unsafe-inline' https://connect.facebook.net${isDev ? " 'unsafe-eval'" : ""}`,
  // 'unsafe-inline' porque el sitio usa style={{...}} inline extensamente
  // (no hay forma simple de pasar a nonces sin tocar cientos de componentes).
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: https:",
  "connect-src 'self' https://nominatim.openstreetmap.org https://*.public.blob.vercel-storage.com https://vercel.com https://*.r2.cloudflarestorage.com https://www.facebook.com https://connect.facebook.net",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Fase 4B.2: build:test/start:test corren con SUPABASE_TEST_ENV=local
  // (ver scripts/test-env.mjs) -- un directorio de build separado evita
  // mezclar ese .next con el de `npm run build` normal. Importa porque
  // las variables NEXT_PUBLIC_* quedan inlineadas en el bundle del
  // cliente en el momento del build, no se leen de nuevo en runtime: si
  // compartieran el mismo .next, el que se construyó último "ganaría"
  // para los dos, sin aviso.
  distDir: process.env.SUPABASE_TEST_ENV === "local" ? ".next-test" : ".next",
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Excluye /gestion-ssjblue y /api/admin a propósito: esas rutas
        // ponen su propia CSP (por nonce) en proxy.ts. Si este bloque
        // también las matcheara, el navegador recibiría dos headers
        // Content-Security-Policy (se intersectan, no se reemplazan) y el
        // nonce dejaría de alcanzar para que corran los scripts del admin.
        source: "/((?!gestion-ssjblue|api/admin).*)",
        headers: [{ key: "Content-Security-Policy", value: CSP }],
      },
    ];
  },
};

export default nextConfig;
