import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

const BACKEND_URL = process.env.INTERNAL_API_URL || "http://localhost:8000";
const SERVICE_SECRET = process.env.SERVICE_SECRET || "";

async function handler(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  // 1. Validate session with Better Auth
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  // 2. Build target URL
  const { path } = await params;
  const targetPath = "/" + path.join("/");
  const searchParams = req.nextUrl.searchParams.toString();
  const targetUrl = `${BACKEND_URL}${targetPath}${searchParams ? `?${searchParams}` : ""}`;

  // 3. Forward headers + service secret
  const forwardHeaders = new Headers();
  forwardHeaders.set("x-service-secret", SERVICE_SECRET);
  forwardHeaders.set("x-user-id", session.user.id);

  const contentType = req.headers.get("content-type") || "";
  if (contentType && !contentType.includes("multipart/form-data")) {
    forwardHeaders.set("content-type", contentType);
  }

  // 4. Forward the request
  let body: BodyInit | null = null;
  if (!["GET", "HEAD"].includes(req.method)) {
    if (contentType.includes("multipart/form-data")) {
      body = await req.blob();
      // Let the fetch set the multipart boundary from the original request
      const originalCT = req.headers.get("content-type");
      if (originalCT) forwardHeaders.set("content-type", originalCT);
    } else {
      body = await req.text();
    }
  }

  try {
    const backendRes = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body,
    });

    const responseHeaders = new Headers();
    responseHeaders.set(
      "content-type",
      backendRes.headers.get("content-type") || "application/json"
    );

    const responseBody = await backendRes.arrayBuffer();
    return new NextResponse(responseBody, {
      status: backendRes.status,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error("[Proxy] Backend request failed:", err);
    return NextResponse.json(
      { detail: "Backend service unavailable" },
      { status: 503 }
    );
  }
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
