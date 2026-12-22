// Apple Wallet web service: error reports from devices.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  console.warn("apple wallet log", JSON.stringify(body)?.slice(0, 2000));
  return new Response(null, { status: 200 });
}
