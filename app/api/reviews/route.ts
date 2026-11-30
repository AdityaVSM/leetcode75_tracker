import { NextResponse } from "next/server";
import { currentUserId } from "@/lib/auth";
import { addReview, ready } from "@/lib/db";
import { addDays } from "@/lib/srs";
import { RATINGS } from "@/lib/types";

export const dynamic = "force-dynamic";

const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

/** True for a real calendar date in YYYY-MM-DD form (rejects 2026-02-31 etc.). */
function isRealDate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export async function POST(req: Request) {
  try {
    const uid = await currentUserId();
    if (!uid) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== "object") return bad("Invalid request body");
    if (!Number.isInteger(b.lcId)) return bad("Invalid problem");
    if (!(RATINGS as readonly string[]).includes(b.rating)) return bad("Pick a rating");
    if (!isRealDate(b.reviewDate)) return bad("Invalid date");
    // Allow one day of slack: the browser's "today" can be ahead of the server's UTC date.
    const latest = addDays(new Date().toISOString().slice(0, 10), 1);
    if (b.reviewDate > latest) return bad("Date can't be in the future");
    if (b.timeMin != null && !(Number.isFinite(b.timeMin) && b.timeMin >= 0 && b.timeMin <= 1440))
      return bad("Time must be between 0 and 1440 minutes");
    if (b.takeaway != null && typeof b.takeaway !== "string") return bad("Invalid takeaway");
    if (typeof b.takeaway === "string" && b.takeaway.length > 2000) return bad("Takeaway is too long (max 2000 characters)");

    await ready();
    const r = await addReview(uid, {
      lcId: b.lcId,
      reviewDate: b.reviewDate,
      rating: b.rating,
      timeMin: b.timeMin == null ? null : Math.round(b.timeMin),
      independent: b.independent !== false,
      takeaway: typeof b.takeaway === "string" && b.takeaway.trim() ? b.takeaway.trim() : null,
    });
    if (!r) return NextResponse.json({ error: "Unknown problem" }, { status: 404 });
    return NextResponse.json(r, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
