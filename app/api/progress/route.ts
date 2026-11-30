import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/auth";
import { ready, resetProgress } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Restart from scratch: clears the signed-in user's statuses, notes and attempts. */
export async function DELETE() {
  try {
    const uid = await currentUserId();
    if (!uid) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    await ready();
    return NextResponse.json({ ok: true, cleared: await resetProgress(uid) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
