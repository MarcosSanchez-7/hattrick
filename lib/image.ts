/**
 * Variantes de tamaño de imagen, derivadas por convención de nombre de
 * archivo — nunca se guardan como campo aparte en la base. El pipeline de
 * subida (app/api/admin/upload/optimize/route.ts) genera "-card"/"-thumb"
 * al lado del archivo original ("full") para cada imagen que sube; acá
 * solo se arma la URL correspondiente para pedir la variante correcta
 * según el contexto (grilla, miniatura, imagen grande).
 */

export const OWN_BLOB_HOST = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//i;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Vercel Blob quedó bloqueado por exceder su cuota gratuita (ver fase de
// migración a Cloudflare R2); las subidas nuevas van a R2, pero las ~1.938
// imágenes ya existentes siguen en Blob hasta que se migren aparte. Por eso
// conviven los dos regex: OWN_BLOB_HOST identifica específicamente lo que
// todavía está en Blob (lo sigue necesitando el borrado y la futura
// migración), OWN_R2_HOST lo nuevo en R2, e isOwnImageHost() es "es nuestra,
// sin importar cuál de los dos proveedores".
const r2PublicBase = process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL;
export const OWN_R2_HOST = r2PublicBase
  ? new RegExp(`^${escapeRegExp(r2PublicBase.replace(/\/$/, ""))}/`, "i")
  : /(?!)/;

export function isOwnImageHost(url: string): boolean {
  return OWN_BLOB_HOST.test(url) || OWN_R2_HOST.test(url);
}

export type ImageSize = "thumb" | "card" | "detail" | "full";

export function imageVariant(url: string, size: ImageSize): string {
  // "full" es el archivo tal cual se guardó siempre, sin cambios. URLs que
  // no son nuestras (ej. una pegada a mano en el Hero desde i.pinimg.com)
  // tampoco se tocan — no existe ningún archivo "-thumb"/"-card" ahí, y armar
  // esa URL rompería la imagen.
  if (size === "full" || !isOwnImageHost(url)) return url;

  const dot = url.lastIndexOf(".");
  if (dot === -1) return url;
  // Las variantes chicas siempre se suben como .webp (ver optimize/route.ts),
  // incluso para GIF (que guarda el "full" tal cual, sin recodificar) — por
  // eso acá se fuerza la extensión en vez de reusar la del archivo original.
  return `${url.slice(0, dot)}-${size}.webp`;
}
