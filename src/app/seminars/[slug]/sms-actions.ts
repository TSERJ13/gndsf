"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { normalizeGePhone, sendOtp, smsConfigured } from "@/lib/gosms";

export type SendCodeResult = { ok: true; hash: string } | { ok: false; error: string };

// Rate limits protect the SMS balance from abuse:
//  • 3 codes per phone per 10 minutes
//  • 10 codes per IP per hour
export async function sendSmsCode(rawPhone: string): Promise<SendCodeResult> {
  const phone = normalizeGePhone(String(rawPhone ?? ""));
  if (!phone) return { ok: false, error: "შეიყვანეთ სწორი ქართული მობილურის ნომერი (მაგ. 5XX XXX XXX)." };
  if (!smsConfigured()) return { ok: false, error: "SMS სერვისი ჯერ არ არის მორგებული. დაგვიკავშირდით ტელეფონით." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const ipHash = createHash("sha256").update(`seminar:${ip}`).digest("hex").slice(0, 32);

  const now = Date.now();
  const [byPhone, byIp] = await Promise.all([
    db.seminarSmsSend.count({ where: { phone, createdAt: { gt: new Date(now - 10 * 60_000) } } }),
    db.seminarSmsSend.count({ where: { ipHash, createdAt: { gt: new Date(now - 60 * 60_000) } } }),
  ]);
  if (byPhone >= 3 || byIp >= 10) return { ok: false, error: "ძალიან ბევრი მცდელობა. სცადეთ რამდენიმე წუთში." };

  await db.seminarSmsSend.create({ data: { phone, ipHash } });
  const r = await sendOtp(phone);
  if (!r.ok) return { ok: false, error: "კოდის გაგზავნა ვერ მოხერხდა. სცადეთ თავიდან." };
  return { ok: true, hash: r.hash };
}
