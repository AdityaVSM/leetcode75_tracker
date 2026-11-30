import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/auth";
import { getAll, ready } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const uid = await currentUserId();
    if (!uid) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    await ready();
    return NextResponse.json(await getAll(uid));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
