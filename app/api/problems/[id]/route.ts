import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/auth";
import { ready, updateProblem } from "@/lib/db";
import { RATINGS, STATUSES } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const uid = await currentUserId();
    if (!uid) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    await ready();
    const body = await req.json();
    if ("status" in body && !(STATUSES as readonly string[]).includes(body.status)) return NextResponse.json({ error: "Bad status" }, { status: 400 });
    if (body.manualRating && !(RATINGS as readonly string[]).includes(body.manualRating)) return NextResponse.json({ error: "Bad rating" }, { status: 400 });
    if (body.firstSolved && !/^\d{4}-\d{2}-\d{2}$/.test(body.firstSolved)) return NextResponse.json({ error: "Bad date" }, { status: 400 });
    const p = await updateProblem(uid, Number(params.id), body);
    return p ? NextResponse.json(p) : NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
