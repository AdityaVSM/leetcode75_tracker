import { NextResponse, type NextRequest } from "next/server";

/** Optional HTTP Basic auth. Set APP_PASSWORD in Vercel env vars to lock the app (any username). */
export function middleware(req: NextRequest) {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return NextResponse.next();
  const header = req.headers.get("authorization");
  if (header?.startsWith("Basic ")) {
    try {
      const [, pass] = atob(header.slice(6)).split(/:(.*)/s);
      if (pass === pw) return NextResponse.next();
    } catch {}
  }
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="LeetCode 75 Tracker"' },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
