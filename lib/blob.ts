import "server-only";
import { del } from "@vercel/blob";
import { DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { getR2Client, R2_BUCKET } from "@/lib/r2";
import { OWN_BLOB_HOST, OWN_R2_HOST, imageVariant } from "@/lib/image";

function keyFromR2Url(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
}

/**
 * Borra una imagen y sus variantes derivadas (-card/-thumb/-detail, ver
 * lib/image.ts) del proveedor que corresponda (Vercel Blob o Cloudflare R2,
 * según el host de la URL). Se llama cuando una imagen deja de estar
 * referenciada (se reemplaza, se saca de la galería, o se borra el
 * producto/parche/categoría dueño) -- sin esto el objeto queda huérfano para
 * siempre, ocupando espacio sin que nada lo use.
 *
 * Nunca tira: un borrado que falla (ya no existe, blip de red, o el store de
 * Blob está bloqueado) no debe voltear la operación de base de datos que ya
 * se hizo con éxito.
 */
export async function deleteImagesWithVariants(urls: string[]): Promise<void> {
  const blobUrls = urls.filter((u) => OWN_BLOB_HOST.test(u));
  const r2Urls = urls.filter((u) => OWN_R2_HOST.test(u));

  if (blobUrls.length > 0) {
    const all = blobUrls.flatMap((u) => [
      u,
      imageVariant(u, "card"),
      imageVariant(u, "thumb"),
      imageVariant(u, "detail"),
    ]);
    try {
      await del(all);
    } catch (err) {
      console.error("No se pudieron borrar algunos blobs huérfanos (Vercel Blob):", err);
    }
  }

  if (r2Urls.length > 0) {
    const allKeys = r2Urls
      .flatMap((u) => [u, imageVariant(u, "card"), imageVariant(u, "thumb"), imageVariant(u, "detail")])
      .map(keyFromR2Url);
    try {
      await getR2Client().send(
        new DeleteObjectsCommand({
          Bucket: R2_BUCKET,
          Delete: { Objects: allKeys.map((Key) => ({ Key })) },
        }),
      );
    } catch (err) {
      console.error("No se pudieron borrar algunos objetos huérfanos (R2):", err);
    }
  }
}
