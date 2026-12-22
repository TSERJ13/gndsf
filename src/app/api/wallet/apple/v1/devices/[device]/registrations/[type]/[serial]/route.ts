import { db } from "@/lib/db";
import { checkPassAuth, passTypeId } from "@/lib/applePass";

// Apple Wallet web service: a device adds (POST) or removes (DELETE) a pass.
type P = { params: Promise<{ device: string; type: string; serial: string }> };

export async function POST(req: Request, { params }: P) {
  const { device, type, serial } = await params;
  if (type !== passTypeId() || !checkPassAuth(req, serial)) return new Response(null, { status: 401 });
  const body = (await req.json().catch(() => null)) as { pushToken?: string } | null;
  if (!body?.pushToken) return new Response(null, { status: 400 });
  const had = await db.walletDevice.findUnique({ where: { deviceId_serial: { deviceId: device, serial } } });
  await db.walletDevice.upsert({
    where: { deviceId_serial: { deviceId: device, serial } },
    create: { deviceId: device, serial, pushToken: body.pushToken },
    update: { pushToken: body.pushToken },
  });
  return new Response(null, { status: had ? 200 : 201 });
}

export async function DELETE(req: Request, { params }: P) {
  const { device, type, serial } = await params;
  if (type !== passTypeId() || !checkPassAuth(req, serial)) return new Response(null, { status: 401 });
  await db.walletDevice.deleteMany({ where: { deviceId: device, serial } });
  return new Response(null, { status: 200 });
}
