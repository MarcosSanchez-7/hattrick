import { NextResponse, type NextRequest } from "next/server";
import { ipAddress } from "@vercel/functions";
import { verifyAdminSessionToken } from "@/lib/admin-auth";
import { checkAdminRateLimit, checkStrictRateLimit } from "@/lib/rate-limit";

const COOKIE_NAME = "hattrick_admin_session";

const PUBLIC_ADMIN_PATHS = ["/gestion-ssjblue/login", "/gestion-ssjblue/setup"];
const PUBLIC_API_PATHS = [
  "/api/admin/login",
  "/api/admin/setup",
  "/api/admin/logout",
];

// Login y setup permiten pocos intentos por minuto (fuerza bruta); el resto
// del panel usa un límite más generoso, solo para frenar abuso en bucle.
const STRICT_RATE_LIMIT_PATHS = [
  "/gestion-ssjblue/login",
  "/gestion-ssjblue/setup",
  "/api/admin/login",
  "/api/admin/setup",
];

const isDev = process.env.NODE_ENV === "development";

/**
 * CSP del panel de admin, por nonce en vez de 'unsafe-inline' en
 * script-src (ver next.config.ts para la CSP del storefront público, que
 * se queda con 'unsafe-inline' a propósito). Viable acá sin costo real
 * porque TODO /gestion-ssjblue/** y /api/admin/** ya es contenido dinámico
 * (sesión de por medio, nunca tuvo ISR que perder) -- hacerlo sitewide sí
 * tiene costo real: Next.js exige rendering dinámico en cualquier página
 * que use el nonce, lo que apagaría el ISR del storefront (home, fichas de
 * producto, categorías), documentado como la razón de no hacerlo ahí.
 */
function buildAdminCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: https:",
    "connect-src 'self' https://nominatim.openstreetmap.org https://*.public.blob.vercel-storage.com https://vercel.com https://*.r2.cloudflarestorage.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * proxy.ts (antes middleware.ts — renombrado en Next.js 16). Responsable de
 * tres cosas para /gestion-ssjblue/** y /api/admin/**: (1) rate limiting por
 * IP (ver lib/rate-limit.ts), (2) chequeo OPTIMISTA de la sesión del panel
 * de admin (solo firma/expiración del JWT, sin tocar la base — el chequeo
 * autoritativo vive en app/gestion-ssjblue/(protected)/layout.tsx y, desde
 * la Fase 8B.2, en cada operación protegida vía lib/admin-authorize.ts,
 * ambos con getCurrentAdmin()) y (3) la CSP por nonce del admin (ver
 * buildAdminCsp).
 *
 * Consecuencia concreta de que este chequeo sea optimista (Fase 8B.2): el
 * `session.role` de la rama de "vendedor" más abajo viene del JWT, no de
 * una consulta fresca -- si a alguien le cambian el rol (en cualquier
 * dirección) DESPUÉS de haber iniciado sesión, esta rama sigue decidiendo
 * con el rol viejo hasta que ese JWT se renueve (nuevo login) o expire (30
 * días). Dos casos posibles, con impacto muy distinto:
 *   - Promovido DESDE vendedor (ahora editor/viewer/superadmin): esta rama
 *     sigue tratándolo como vendedor -- queda temporalmente MÁS
 *     restringido de lo que le corresponde (solo Inventario). Molesto, no
 *     riesgoso: solo tiene que volver a loguearse.
 *   - Degradado A vendedor (o a cualquier rol con menos permisos) desde
 *     otro rol: esta rama NO lo detecta (su JWT viejo no dice "vendedor"),
 *     así que seguiría pasando esta rama como si nada. Esto NO es una
 *     brecha real porque la autorización real de cada endpoint/página ya
 *     no depende de esta rama -- depende de requireAdminPermission()/
 *     requireAdminPageAccess() (lib/admin-authorize.ts), que vuelven a
 *     consultar getCurrentAdmin() (fresco, sin caché entre requests) en
 *     cada operación protegida y usan el rol ACTUAL de la base, no el del
 *     JWT. Esta rama queda como un filtro de borde barato y específico de
 *     UX para vendedor (evita el viaje de ida y vuelta de un 403 en la
 *     página, no en la API) -- nunca la única defensa.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/admin");

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildAdminCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const next = () => {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", csp);
    return response;
  };

  const ip = ipAddress(request);
  if (ip) {
    const isStrict = STRICT_RATE_LIMIT_PATHS.includes(pathname);
    const { limited, retryAfterSeconds } = isStrict
      ? await checkStrictRateLimit(ip)
      : await checkAdminRateLimit(ip);

    if (limited) {
      if (isApi) {
        return NextResponse.json(
          { error: "Demasiados intentos, esperá un momento." },
          {
            status: 429,
            headers: retryAfterSeconds ? { "Retry-After": String(retryAfterSeconds) } : {},
          },
        );
      }
      return new NextResponse(
        "Demasiados intentos. Esperá un momento y volvé a intentar.",
        { status: 429, headers: { "Content-Type": "text/plain; charset=utf-8" } },
      );
    }
  }

  if (PUBLIC_ADMIN_PATHS.includes(pathname) || PUBLIC_API_PATHS.includes(pathname)) {
    return next();
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;
  const session = token ? await verifyAdminSessionToken(token) : null;

  if (!session) {
    if (isApi) {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/gestion-ssjblue/login", request.url));
  }

  // Vendedor: acceso de solo lectura, únicamente a Inventario. Se resuelve
  // acá (no página por página) para que ninguna sección nueva se olvide de
  // excluirla, y para cerrar de un saque cualquier endpoint de escritura.
  //
  // "Solo lectura" NO significa "cualquier GET de /api/admin/**" -- eso
  // dejaba leer clientes, ventas y site_settings crudo con un curl directo,
  // aunque la UI de vendedor nunca llegue a mostrar esas secciones (la
  // restricción de la UI no protege la API). /gestion-ssjblue/inventario
  // obtiene sus datos server-side (getAllProducts/getAllCategories en
  // lib/data.ts, nunca vía fetch del navegador), así que hoy vendedor no
  // necesita leer NINGÚN endpoint de la API por GET -- la allowlist queda
  // vacía a propósito. Si una futura pantalla de solo-inventario necesita
  // leer algo más por API, agregar su prefijo acá a mano.
  const VENDEDOR_ALLOWED_GET_PREFIXES: string[] = [];

  if (session.role === "vendedor") {
    if (isApi) {
      if (pathname === "/api/admin/heartbeat") {
        if (request.method !== "POST") {
          return NextResponse.json(
            { error: "Tu usuario es de solo lectura." },
            { status: 403 },
          );
        }
      } else if (
        request.method !== "GET" ||
        !VENDEDOR_ALLOWED_GET_PREFIXES.some((prefix) => pathname.startsWith(prefix))
      ) {
        return NextResponse.json(
          { error: "Tu usuario es de solo lectura." },
          { status: 403 },
        );
      }
    } else if (pathname !== "/gestion-ssjblue/inventario") {
      return NextResponse.redirect(new URL("/gestion-ssjblue/inventario", request.url));
    }
  }

  return next();
}

export const config = {
  matcher: ["/gestion-ssjblue/:path*", "/api/admin/:path*"],
};
