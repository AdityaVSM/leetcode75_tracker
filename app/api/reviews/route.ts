import { NextResponse } from "next/server";
import { addReview, ready } from "@/lib/db";
import { RATINGS } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    await ready();
    const b = await req.json();
    if (!Number.isInteger(b.lcId) || !/^\d{4}-\d{2}-\d{2}$/.test(b.reviewDate) || !(RATINGS as readonly string[]).includes(b.rating))
      return NextResponse.json({ error: "Invalid review" }, { status: 400 });
    const r = await addReview({
      lcId: b.lcId,
      reviewDate: b.reviewDate,
      rating: b.rating,
      timeMin: Number.isFinite(b.timeMin) ? Math.round(b.timeMin) : null,
      independent: b.independent !== false,
      takeaway: typeof b.takeaway === "string" && b.takeaway.trim() ? b.takeaway.trim() : null,
    });
    return NextResponse.json(r, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
