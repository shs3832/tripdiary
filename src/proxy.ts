import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const evalSource = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  const basePolicy = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${evalSource}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    basePolicy,
  ].join("; ");

  const headers = new Headers(request.headers);
  // Next.js reads the request policy to add the nonce to its document scripts.
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  if (process.env.VERCEL_ENV === "preview") {
    response.headers.set("Content-Security-Policy-Report-Only", policy);
  } else {
    response.headers.set("Content-Security-Policy", policy);
  }
  return response;
}

export const config = { matcher: ["/", "/login", "/trips/:path*"] };
