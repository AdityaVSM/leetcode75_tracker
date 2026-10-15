import { NextResponse } from "next/server";
import { ready, saveSettings } from "@/lib/db";
import { sanitizeSettings } from "@/lib/srs";

export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  try {
    await ready();
    const s = await saveSettings(sanitizeSettings(await req.json()));
    return NextResponse.json(s);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
