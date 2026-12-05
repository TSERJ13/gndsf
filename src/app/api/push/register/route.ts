import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Called by the mobile app on every launch. Links the device to the signed-in
// user (or clears the link after logout) so pushes can be targeted by role.
export async function POST(req: Request) {
  let body: { token?: unknown; platform?: unknown } = {};
  try { body = await req.json(); } catch { /* empty */ }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const platform = body.platform === "ios" || body.platform === "android" ? body.platform : null;
  if (!platform || token.length < 20 || token.length > 4096 || /\s/.test(token)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id ?? null;
  try {
    await db.deviceToken.upsert({
      where: { token },
      update: { userId, platform, lastSeenAt: new Date() },
      create: { token, platform, userId },
    });
  } catch (e) {
    console.error("push register failed:", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
