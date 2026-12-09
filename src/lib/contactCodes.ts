import { createHash, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { studioEmailCode } from "@/lib/notify";
import { normalizeGePhone, sendOtp, verifyOtp } from "@/lib/gosms";

// Confirmation codes for a phone number or an e-mail address, shared by the studio
// application and the athlete form. Each StudioSignup row is one code sent to one
// address: an e-mail row has `phone` = "", a phone row has `email` = "".

const LIFETIME_MS = 60 * 60_000;
const RESEND_WAIT_MS = 60_000;
const MAX_TRIES = 5; // wrong codes per sent code
const PER_ADDRESS_PER_HOUR = 4;
const PER_CHANNEL_PER_HOUR = 30; // protects the SMS balance from bots

export type Channel = "email" | "phone";
export type CodeError = "email" | "phone" | "limit" | "send" | "wait" | "failed" | "expired" | "tries" | "code";

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const hashCode = (id: string, code: string) => createHash("sha256").update(`${id}:${code}`).digest("hex");
const fresh = (row: { createdAt: Date }) => Date.now() - row.createdAt.getTime() < LIFETIME_MS;

/** The address a code can be sent to, in the form it is stored (e-mail lower-case, phone 995…). */
export function normalizeTarget(channel: Channel, raw: string): string | null {
  const text = String(raw).trim().slice(0, 160);
  if (channel === "email") return isEmail(text) ? text.toLowerCase() : null;
  return normalizeGePhone(text);
}

export async function issueCode<E extends string = never>(
  channel: Channel,
  raw: string,
  precheck?: (target: string) => Promise<E | null>,
): Promise<{ id: string } | { error: CodeError | E }> {
  const byEmail = channel === "email";
  const target = normalizeTarget(channel, raw);
  if (!target) return { error: byEmail ? "email" : "phone" };

  try {
    if (precheck) {
      const problem = await precheck(target);
      if (problem) return { error: problem };
    }
    const since = new Date(Date.now() - LIFETIME_MS);
    await db.studioSignup.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * LIFETIME_MS) } } });
    const same = byEmail ? { email: target } : { phone: target };
    const [mine, all, last] = await Promise.all([
      db.studioSignup.count({ where: { ...same, createdAt: { gt: since } } }),
      db.studioSignup.count({ where: { ...(byEmail ? { phone: "" } : { email: "" }), createdAt: { gt: since } } }),
      db.studioSignup.findFirst({ where: same, orderBy: { createdAt: "desc" } }),
    ]);
    if (mine >= PER_ADDRESS_PER_HOUR || all >= PER_CHANNEL_PER_HOUR) return { error: "limit" };
    if (last && Date.now() - last.createdAt.getTime() < RESEND_WAIT_MS) return { error: "wait" };

    const row = await db.studioSignup.create({
      data: { email: "", phone: "", ...same, name: "", city: "", contactName: "", passwordHash: "" },
    });
    if (byEmail) {
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      await db.studioSignup.update({ where: { id: row.id }, data: { emailCodeHash: hashCode(row.id, code) } });
      return (await studioEmailCode(target, code)) ? { id: row.id } : { error: "send" };
    }
    const sms = await sendOtp(target);
    if (!sms.ok) return { error: "send" };
    await db.studioSignup.update({ where: { id: row.id }, data: { smsHash: sms.hash } });
    return { id: row.id };
  } catch (e) {
    console.error("confirmation code not sent:", e);
    return { error: "failed" };
  }
}

export async function confirmCode(id: string, rawCode: string): Promise<{ ok: true } | { error: CodeError }> {
  const row = await db.studioSignup.findUnique({ where: { id: String(id) } });
  if (!row || !fresh(row)) return { error: "expired" };
  const byEmail = row.email !== "";
  if (byEmail ? row.emailOk : row.phoneOk) return { ok: true };

  // Count the try first, atomically, so parallel guesses cannot pass the limit.
  const { count } = await db.studioSignup.updateMany({
    where: byEmail ? { id: row.id, emailTries: { lt: MAX_TRIES } } : { id: row.id, smsTries: { lt: MAX_TRIES } },
    data: byEmail ? { emailTries: { increment: 1 } } : { smsTries: { increment: 1 } },
  });
  if (!count) return { error: "tries" };

  const code = String(rawCode).replace(/\D/g, "").slice(0, 8);
  const right = byEmail
    ? row.emailCodeHash === hashCode(row.id, code)
    : !!row.smsHash && (await verifyOtp(row.phone, row.smsHash, code));
  if (!right) return { error: "code" };
  await db.studioSignup.update({ where: { id: row.id }, data: byEmail ? { emailOk: true } : { phoneOk: true } });
  return { ok: true };
}

/** True when `id` is a recent, confirmed code for exactly this address (already normalized). */
export async function isConfirmed(id: string, channel: Channel, target: string): Promise<boolean> {
  const row = await db.studioSignup.findUnique({ where: { id: String(id).slice(0, 60) } });
  if (!row || !fresh(row)) return false;
  return channel === "email" ? row.emailOk && row.email === target : row.phoneOk && row.phone === target;
}

export async function forgetCodes(addresses: { email?: string; phone?: string }) {
  const or = [addresses.email ? { email: addresses.email } : null, addresses.phone ? { phone: addresses.phone } : null].filter(Boolean) as { email?: string; phone?: string }[];
  if (or.length) await db.studioSignup.deleteMany({ where: { OR: or } });
}
