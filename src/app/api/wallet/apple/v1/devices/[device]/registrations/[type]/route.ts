import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { passTypeId } from "@/lib/applePass";

// Apple Wallet web service: which of this device's passes may have changed.
// Passes are cheap to rebuild, so every registered pass is reported.
export async function GET(_req: Request, { params }: { params: Promise<{ device: string; type: string }> }) {
  const { device, type } = await params;
  if (type !== passTypeId()) return new Response(null, { status: 404 });
  const rows = await db.walletDevice.findMany({ where: { deviceId: device }, select: { serial: true } });
  if (!rows.length) return new Response(null, { status: 204 });
  return NextResponse.json({ serialNumbers: rows.map((r) => r.serial), lastUpdated: String(Date.now()) });
}
