import { NextResponse, type NextRequest } from "next/server";
import { signOut } from "@/auth";

// Logout is a plain form POST rather than a Server Action: action ids change on every
// deploy, so a tab opened before a deploy had a "log out" button that did nothing.
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== host)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  await signOut({ redirect: false });
  // 303: the browser follows with a GET and loads a fresh, signed-out page
  return new NextResponse(null, { status: 303, headers: { Location: "/" } });
}
