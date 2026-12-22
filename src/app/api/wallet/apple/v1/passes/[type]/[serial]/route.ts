import { buildApplePass, checkPassAuth, passTypeId } from "@/lib/applePass";

// Apple Wallet web service: the latest version of a pass.
export async function GET(req: Request, { params }: { params: Promise<{ type: string; serial: string }> }) {
  const { type, serial } = await params;
  if (type !== passTypeId() || !checkPassAuth(req, serial)) return new Response(null, { status: 401 });
  const pass = await buildApplePass({ gid: serial });
  if (!pass) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(pass.buffer), {
    headers: { "Content-Type": "application/vnd.apple.pkpass", "Last-Modified": new Date().toUTCString() },
  });
}
