import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getR2Client, R2_BUCKET, r2PublicUrl } from "@/lib/r2";
import { requireAdminPermission } from "@/lib/admin-authorize";

// Sin image/svg+xml a propósito: un SVG puede llevar <script> embebido — ver
// app/api/admin/upload/optimize/route.ts, que tampoco lo acepta. El catálogo
// son fotos, no vectores.
const ALLOWED_CONTENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

/**
 * Firma una URL de subida directa a Cloudflare R2 (PUT) para que el
 * navegador suba el archivo ORIGINAL sin pasar por esta función — así una
 * foto pesada (HEIC de iPhone, 15-20 MB) no choca con el límite de tamaño de
 * petición de las funciones serverless (~4.5 MB). El procesado real
 * (convertir, redimensionar, comprimir) pasa después en
 * /api/admin/upload/optimize, a partir de la URL ya subida.
 *
 * Reemplaza al token de @vercel/blob/client: R2 es compatible con S3, no
 * tiene un equivalente exacto a ese token, así que el patrón estándar para
 * subida directa desde el navegador es una URL firmada.
 */
export async function POST(request: Request) {
  const check = await requireAdminPermission("uploads.write");
  if ("error" in check) return check.error;

  let contentType: string | undefined;
  try {
    const body = (await request.json()) as { contentType?: unknown };
    contentType = typeof body?.contentType === "string" ? body.contentType : undefined;
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  if (!contentType || !ALLOWED_CONTENT_TYPES.has(contentType)) {
    return NextResponse.json({ error: "Tipo de archivo no admitido." }, { status: 400 });
  }

  // Prefijo "raw/" a propósito: si queda huérfano (el usuario cierra la
  // pestaña entre este PUT y la llamada a /optimize), queda identificable y
  // barrible por prefijo, igual que pasaba antes con Vercel Blob.
  const key = `raw/${randomUUID()}`;

  try {
    const uploadUrl = await getSignedUrl(
      getR2Client(),
      new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, ContentType: contentType }),
      { expiresIn: 60 },
    );
    return NextResponse.json({ uploadUrl, publicUrl: r2PublicUrl(key) });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo generar el permiso de subida.",
      },
      { status: 400 },
    );
  }
}
