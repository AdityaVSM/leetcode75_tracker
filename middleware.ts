import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

/** Everything except the login page and auth endpoints requires a signed-in user. */
export async function middleware(req: NextRequest) {
  if (!process.env.NEXTAUTH_SECRET) {
    // Without it, sessions can't be verified and every sign-in silently bounces back to /login.
    return new NextResponse("Server misconfigured: NEXTAUTH_SECRET is not set (see .env.example).", { status: 500 });
  }
  const token = await getToken({ req });
  if (token?.uid) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const url = new URL("/login", req.url);
  if (req.nextUrl.pathname !== "/") url.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!login|api/auth|api/register|_next/static|_next/image|favicon.ico).*)"] };
