import "server-only";
import { S3Client } from "@aws-sdk/client-s3";

export const R2_BUCKET = process.env.R2_BUCKET_NAME ?? "";

let client: S3Client | null = null;

/** Cliente S3 apuntando al endpoint de Cloudflare R2 (compatible con el SDK
 * de AWS). Se crea una sola vez y se reusa. Lanza recién al primer uso real
 * (no al importar el módulo) para no tirar abajo rutas no relacionadas si
 * falta una env var en un entorno mal configurado. */
export function getR2Client(): S3Client {
  if (client) return client;
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Faltan credenciales de Cloudflare R2 (R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY).",
    );
  }
  client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  return client;
}

/** Arma la URL pública (r2.dev) a partir de la key del bucket. */
export function r2PublicUrl(key: string): string {
  const base = process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL;
  if (!base) throw new Error("Falta NEXT_PUBLIC_R2_PUBLIC_BASE_URL.");
  return `${base.replace(/\/$/, "")}/${key}`;
}
