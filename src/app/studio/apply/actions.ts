"use server";

import bcrypt from "bcryptjs";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { clubApplicationReceived, federationNewApplication, studioEmailCode } from "@/lib/notify";
import { uploadPhoto } from "@/lib/image";
import { normalizeGePhone, sendOtp, verifyOtp } from "@/lib/gosms";
import { checkApplication, isEmail, LOGO_MAX_BYTES, type ApplyError } from "./validate";

// Public actions — no auth required.
// The phone and the e-mail are each confirmed with a code right in the form; the
// application is accepted only with both confirmed. Nothing is created in Club/User
// until a registry admin approves it (see src/app/portal/club-registrations/actions.ts).
//
// Each StudioSignup row is one code sent to one address: an e-mail row has `phone` = "",
// a phone row has `email` = "". The name/city/password columns are not used.

const LIFETIME_MS = 60 * 60_000;
const RESEND_WAIT_MS = 60_000;
const MAX_TRIES = 5; // wrong codes per sent code
const PER_ADDRESS_PER_HOUR = 4;
const PER_CHANNEL_PER_HOUR = 30; // protects the SMS balance from bots

export type Channel = "email" | "phone";

const hashCode = (id: string, code: string) => createHash("sha256").update(`${id}:${code}`).digest("hex");
const fresh = (row: { createdAt: Date }) => Date.now() - row.createdAt.getTime() < LIFETIME_MS;

async function taken(email: string): Promise<ApplyError | null> {
  const [user, reg] = await Promise.all([
    db.user.findUnique({ where: { email } }),
    db.clubRegistration.findUnique({ where: { email } }),
  ]);
  if (reg?.status === "PENDING") return "pending";
  // A rejected studio may apply again; an approved one or any account may not.
  return user || (reg && reg.status !== "REJECTED") ? "exists" : null;
}

export async function sendCode(channel: Channel, raw: string): Promise<{ id: string } | { error: ApplyError }> {
  const text = String(raw).trim().slice(0, 160);
  const byEmail = channel === "email";
  const target = byEmail ? (isEmail(text) ? text.toLowerCase() : null) : normalizeGePhone(text);
  if (!target) return { error: byEmail ? "email" : "phone" };

  try {
    if (byEmail) {
      const used = await taken(target);
      if (used) return { error: used };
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
    console.error("studio code not sent:", e);
    return { error: "failed" };
  }
}

export async function checkCode(id: string, rawCode: string): Promise<{ ok: true } | { error: ApplyError }> {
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

export async function submitApplication(formData: FormData): Promise<{ ok: true } | { error: ApplyError }> {
  // Hidden field only bots fill in.
  if (String(formData.get("website") ?? "")) return { error: "failed" };

  const text = (key: string, max = 120) => String(formData.get(key) ?? "").trim().slice(0, max);
  const fields = {
    name: text("name"),
    nameEn: text("nameEn"),
    city: text("city", 80),
    phone: text("phone", 40),
    contactName: text("contactName"),
    email: text("email", 160).toLowerCase(),
    password: String(formData.get("password") ?? ""),
    passwordConfirm: String(formData.get("passwordConfirm") ?? ""),
  };
  const invalid = checkApplication(fields);
  if (invalid) return { error: invalid };
  const phone = normalizeGePhone(fields.phone)!;

  try {
    // Both must be confirmed, recently, and for exactly the values being sent.
    const [mail, sms] = await Promise.all(
      ["emailId", "phoneId"].map((key) => db.studioSignup.findUnique({ where: { id: text(key, 60) } })),
    );
    if (!mail?.emailOk || !fresh(mail) || mail.email !== fields.email) return { error: "verify" };
    if (!sms?.phoneOk || !fresh(sms) || sms.phone !== phone) return { error: "verify" };

    const used = await taken(fields.email);
    if (used) return { error: used };

    let logoUrl: string | null = null;
    const logo = formData.get("logo");
    if (logo instanceof File && logo.size > 0) {
      if (logo.size > LOGO_MAX_BYTES) return { error: "logo" };
      if (!process.env.BLOB_READ_WRITE_TOKEN) {
        console.error("studio logo: BLOB_READ_WRITE_TOKEN is not set, file storage is not connected");
        return { error: "storage" };
      }
      logoUrl = await uploadPhoto(logo, `clubs/applications/${randomUUID()}`, "logo").catch((e) => {
        console.error("studio logo upload failed:", e);
        return null;
      });
      if (!logoUrl) return { error: "logo" };
    }

    const data = {
      name: fields.name,
      nameEn: fields.nameEn || null,
      city: fields.city,
      phone: `+${phone}`,
      contactName: fields.contactName,
      passwordHash: await bcrypt.hash(fields.password, 10),
      status: "PENDING" as const,
    };
    await db.clubRegistration.upsert({
      where: { email: fields.email },
      create: { ...data, email: fields.email, logoUrl },
      update: { ...data, logoUrl: logoUrl ?? undefined, createdAt: new Date(), reviewedAt: null, reviewedById: null, rejectReason: null },
    });
    await db.studioSignup.deleteMany({ where: { OR: [{ email: fields.email }, { phone }] } });
  } catch (e) {
    console.error("studio application failed:", e);
    return { error: "failed" };
  }
  await clubApplicationReceived(fields.email, fields.name);
  await federationNewApplication(
    "club",
    fields.name,
    `სტუდია: ${fields.name}\nქალაქი: ${fields.city}\nხელმძღვანელი: ${fields.contactName}\nელფოსტა: ${fields.email}\nტელეფონი: +${phone} (დადასტურებული)`,
  );
  return { ok: true };
}
