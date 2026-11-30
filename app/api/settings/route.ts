import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/auth";
import { ready, saveSettings } from "@/lib/db";
import { sanitizeSettings } from "@/lib/srs";

export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  try {
    const uid = await currentUserId();
    if (!uid) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    await ready();
    const s = await saveSettings(uid, sanitizeSettings(await req.json()));
    return NextResponse.json(s);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
