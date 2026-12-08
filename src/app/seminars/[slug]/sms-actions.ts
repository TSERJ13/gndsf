"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { normalizeGePhone, sendOtp, smsConfigured } from "@/lib/gosms";

export type SendCodeResult = { ok: true; hash: string } | { ok: false; error: string };

// Only a generous safety net against bots draining the SMS balance: one phone may legitimately
// register many people (a coach signing up his dancers), so there is no per-phone limit.
// Repeated sign-ups under the same name are limited in registerParticipant instead.
const IP_PER_HOUR = 60;
export async function sendSmsCode(rawPhone: string): Promise<SendCodeResult> {
  const phone = normalizeGePhone(String(rawPhone ?? ""));
  if (!phone) return { ok: false, error: "შეიყვანეთ სწორი ქართული მობილურის ნომერი (მაგ. 5XX XXX XXX)." };
  if (!smsConfigured()) return { ok: false, error: "SMS სერვისი ჯერ არ არის მორგებული. დაგვიკავშირდით ტელეფონით." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const ipHash = createHash("sha256").update(`seminar:${ip}`).digest("hex").slice(0, 32);

  const now = Date.now();
  const byIp = await db.seminarSmsSend.count({ where: { ipHash, createdAt: { gt: new Date(now - 60 * 60_000) } } });
  if (byIp >= IP_PER_HOUR) return { ok: false, error: "ძალიან ბევრი მცდელობა. სცადეთ რამდენიმე წუთში." };

  await db.seminarSmsSend.create({ data: { phone, ipHash } });
  const r = await sendOtp(phone);
  if (!r.ok) return { ok: false, error: "კოდის გაგზავნა ვერ მოხერხდა. სცადეთ თავიდან." };
  return { ok: true, hash: r.hash };
}
