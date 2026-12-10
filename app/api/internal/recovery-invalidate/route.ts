import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

const AUTHORIZED_MANIFEST_SHA256 =
  "add57dc0b1f6605f5baf53d190df46371601c39510aacf172dae2960720c3aa5";

function isAuthorized(request: NextRequest): boolean {
  const token = process.env.RECOVERY_INVALIDATION_TOKEN;

  return (
    process.env.VERCEL_ENV === "production" &&
    process.env.RECOVERY_INVALIDATION_ENABLED === "true" &&
    Boolean(token) &&
    request.headers.get("authorization") === "Bearer " + token
  );
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !("manifest_sha256" in body) ||
    body.manifest_sha256 !== AUTHORIZED_MANIFEST_SHA256
  ) {
    return NextResponse.json({ error: "Manifiesto no autorizado." }, { status: 400 });
  }

  revalidatePath("/", "layout");
  revalidatePath("/api/meta/feed");
  revalidatePath("/sitemap.xml");
  return NextResponse.json({
    revalidated: true,
    manifest_sha256: AUTHORIZED_MANIFEST_SHA256,
  });
}
