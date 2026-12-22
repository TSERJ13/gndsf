import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { verifyWalletToken } from "@/lib/walletToken";
import { buildApplePass } from "@/lib/applePass";

// Apple Wallet .pkpass for the athlete's own card (see src/lib/applePass.ts).
export async function GET(req: Request) {
  // a signed link (opened in Safari from the app) or the signed-in athlete
  const athleteId =
    verifyWalletToken(new URL(req.url).searchParams.get("t")) ??
    ((await auth())?.user as { athleteId?: string } | undefined)?.athleteId;
  if (!athleteId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const pass = await buildApplePass({ id: athleteId });
  if (!pass) return NextResponse.json({ error: "Apple Wallet არ არის კონფიგურირებული" }, { status: 503 });
  return new NextResponse(new Uint8Array(pass.buffer), {
    headers: {
      "Content-Type": "application/vnd.apple.pkpass",
      "Content-Disposition": `attachment; filename="gndsf-${pass.gid}.pkpass"`,
    },
  });
}
