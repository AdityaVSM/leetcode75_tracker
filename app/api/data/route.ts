import { NextResponse } from "next/server";
import { getAll, ready } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ready();
    return NextResponse.json(await getAll());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
