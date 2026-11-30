import { NextResponse } from "next/server";
import { createUser, findUserByEmail } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  try {
    const b = await req.json().catch(() => ({}));
    const name = typeof b.name === "string" ? b.name.trim() : "";
    const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
    const password = typeof b.password === "string" ? b.password : "";
    if (!name || name.length > 100) return NextResponse.json({ error: "Please enter your name" }, { status: 400 });
    if (!EMAIL_RE.test(email) || email.length > 254) return NextResponse.json({ error: "Please enter a valid email" }, { status: 400 });
    if (password.length < 8 || password.length > 200)
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });

    const taken = { error: "An account with this email already exists. Sign in instead." };
    if (await findUserByEmail(email)) return NextResponse.json(taken, { status: 409 });
    const user = await createUser({ name, email, emailVerified: false, passwordHash: await hashPassword(password), image: null });
    if (!user) return NextResponse.json(taken, { status: 409 });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
