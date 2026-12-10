import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

function isAuthorized(request: NextRequest): boolean {
  const token = process.env.RECOVERY_INVALIDATION_TOKEN;
  const manifestSha256 = process.env.RECOVERY_MANIFEST_SHA256;

  return (
    process.env.VERCEL_ENV === "production" &&
    process.env.RECOVERY_INVALIDATION_ENABLED === "true" &&
    Boolean(token) &&
    Boolean(manifestSha256) &&
    request.headers.get("authorization") === "Bearer " + token
  );
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const manifestSha256 = process.env.RECOVERY_MANIFEST_SHA256;
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !("manifest_sha256" in body) ||
    body.manifest_sha256 !== manifestSha256
  ) {
    return NextResponse.json({ error: "Manifiesto no autorizado." }, { status: 400 });
  }

  revalidatePath("/", "layout");
  revalidatePath("/api/meta/feed");
  revalidatePath("/sitemap.xml");
  return NextResponse.json({ revalidated: true, manifest_sha256: manifestSha256 });
}
