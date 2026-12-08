"use server";

import bcrypt from "bcryptjs";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { clubApplicationReceived, federationNewApplication, studioEmailCode } from "@/lib/notify";
import { uploadPhoto } from "@/lib/image";
import { normalizeGePhone, sendOtp, verifyOtp } from "@/lib/gosms";
import { checkApplication, LOGO_MAX_BYTES, type ApplyError } from "./validate";

// Public actions — no auth required.
// 1) startSignup keeps the details in StudioSignup and sends a code to the e-mail and to the phone.
// 2) confirmCode checks them; only when both are right is the ClubRegistration created.
// Nothing is created in Club/User until a registry admin approves it
// (see src/app/portal/club-registrations/actions.ts).

const LIFETIME_MS = 60 * 60_000;
const RESEND_WAIT_MS = 60_000;
const MAX_TRIES = 5; // wrong codes per sent code
const MAX_SENDS = 3; // codes per channel per signup
const PER_ADDRESS_PER_HOUR = 3; // signups per e-mail or phone
const ALL_PER_HOUR = 30; // protects the SMS balance from bots

export type Channel = "email" | "phone";
export type Step =
  | { error: ApplyError }
  | { id: string; email: string; phone: string; logoUrl: string | null; emailOk: boolean; phoneOk: boolean; done: boolean; error?: ApplyError };

type Signup = Awaited<ReturnType<typeof db.studioSignup.findUniqueOrThrow>>;

const hashCode = (id: string, code: string) => createHash("sha256").update(`${id}:${code}`).digest("hex");

const view = (s: Signup, error?: ApplyError, done = false): Step => ({
  id: s.id, email: s.email, phone: s.phone, logoUrl: s.logoUrl, emailOk: s.emailOk, phoneOk: s.phoneOk, done, error,
});

async function open(id: string) {
  const s = await db.studioSignup.findUnique({ where: { id: String(id) } });
  return s && Date.now() - s.createdAt.getTime() < LIFETIME_MS ? s : null;
}

async function taken(email: string): Promise<ApplyError | null> {
  const [user, reg] = await Promise.all([
    db.user.findUnique({ where: { email } }),
    db.clubRegistration.findUnique({ where: { email } }),
  ]);
  if (reg?.status === "PENDING") return "pending";
  // A rejected studio may apply again; an approved one or any account may not.
  return user || (reg && reg.status !== "REJECTED") ? "exists" : null;
}

async function deliver(s: Signup, channel: Channel): Promise<boolean> {
  if (channel === "email") {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await db.studioSignup.update({
      where: { id: s.id },
      data: { emailCodeHash: hashCode(s.id, code), emailTries: 0, emailSends: { increment: 1 }, emailSentAt: new Date() },
    });
    return studioEmailCode(s.email, code);
  }
  await db.studioSignup.update({ where: { id: s.id }, data: { smsSends: { increment: 1 }, smsSentAt: new Date() } });
  const sms = await sendOtp(s.phone);
  if (!sms.ok) return false;
  await db.studioSignup.update({ where: { id: s.id }, data: { smsHash: sms.hash, smsTries: 0 } });
  return true;
}

export async function startSignup(formData: FormData): Promise<Step> {
  // Hidden field only bots fill in.
  if (String(formData.get("website") ?? "")) return { error: "failed" };

  const text = (key: string, max = 120) => String(formData.get(key) ?? "").trim().slice(0, max);
  const fields = {
    name: text("name"),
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
    const used = await taken(fields.email);
    if (used) return { error: used };

    const since = new Date(Date.now() - LIFETIME_MS);
    // Old signups hold a password hash: remove them.
    await db.studioSignup.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * LIFETIME_MS) } } });
    const [mine, all] = await Promise.all([
      db.studioSignup.count({ where: { createdAt: { gt: since }, OR: [{ email: fields.email }, { phone }] } }),
      db.studioSignup.count({ where: { createdAt: { gt: since } } }),
    ]);
    if (mine >= PER_ADDRESS_PER_HOUR || all >= ALL_PER_HOUR) return { error: "limit" };

    let logoUrl: string | null = null;
    const logo = formData.get("logo");
    if (logo instanceof File && logo.size > 0) {
      if (logo.size > LOGO_MAX_BYTES) return { error: "logo" };
      logoUrl = await uploadPhoto(logo, `clubs/applications/${randomUUID()}`, "logo").catch((e) => {
        console.error("studio logo upload failed:", e);
        return null;
      });
      if (!logoUrl) return { error: "logo" };
    }

    const s = await db.studioSignup.create({
      data: {
        email: fields.email,
        phone,
        name: fields.name,
        city: fields.city,
        contactName: fields.contactName,
        passwordHash: await bcrypt.hash(fields.password, 10),
        logoUrl,
      },
    });
    const [mailed, texted] = await Promise.all([deliver(s, "email"), deliver(s, "phone")]);
    // If one failed, the next screen offers "send again" for it.
    return view(s, mailed && texted ? undefined : "send");
  } catch (e) {
    console.error("studio signup failed:", e);
    return { error: "failed" };
  }
}

export async function signupStatus(id: string): Promise<Step> {
  const s = await open(id);
  return s ? view(s) : { error: "expired" };
}

export async function resendCode(id: string, channel: Channel): Promise<Step> {
  const s = await open(id);
  if (!s) return { error: "expired" };
  const [ok, sends, sentAt] = channel === "email" ? [s.emailOk, s.emailSends, s.emailSentAt] : [s.phoneOk, s.smsSends, s.smsSentAt];
  if (ok) return view(s);
  if (sends >= MAX_SENDS) return view(s, "limit");
  if (sentAt && Date.now() - sentAt.getTime() < RESEND_WAIT_MS) return view(s, "wait");
  return view(s, (await deliver(s, channel)) ? undefined : "send");
}

export async function confirmCode(id: string, channel: Channel, rawCode: string): Promise<Step> {
  let s = await open(id);
  if (!s) return { error: "expired" };
  const code = String(rawCode).replace(/\D/g, "").slice(0, 8);

  if (!(channel === "email" ? s.emailOk : s.phoneOk)) {
    // Count the try first, atomically, so parallel guesses cannot pass the limit.
    const { count } = await db.studioSignup.updateMany({
      where: channel === "email" ? { id: s.id, emailTries: { lt: MAX_TRIES } } : { id: s.id, smsTries: { lt: MAX_TRIES } },
      data: channel === "email" ? { emailTries: { increment: 1 } } : { smsTries: { increment: 1 } },
    });
    if (!count) return view(s, "tries");
    const right = channel === "email"
      ? s.emailCodeHash === hashCode(s.id, code)
      : !!s.smsHash && (await verifyOtp(s.phone, s.smsHash, code));
    if (!right) return view(s, "code");
    s = await db.studioSignup.update({ where: { id: s.id }, data: channel === "email" ? { emailOk: true } : { phoneOk: true } });
  }
  if (!s.emailOk || !s.phoneOk) return view(s);

  // Both confirmed: send the application to the federation.
  const used = await taken(s.email);
  if (used) return view(s, used);
  const data = {
    name: s.name,
    city: s.city,
    phone: `+${s.phone}`,
    contactName: s.contactName,
    passwordHash: s.passwordHash,
    status: "PENDING" as const,
  };
  try {
    await db.clubRegistration.upsert({
      where: { email: s.email },
      create: { ...data, email: s.email, logoUrl: s.logoUrl },
      update: { ...data, logoUrl: s.logoUrl ?? undefined, createdAt: new Date(), reviewedAt: null, reviewedById: null, rejectReason: null },
    });
  } catch (e) {
    console.error("studio application failed:", e);
    return view(s, "failed");
  }
  await db.studioSignup.deleteMany({ where: { email: s.email } });
  await clubApplicationReceived(s.email, s.name);
  await federationNewApplication(
    "club",
    s.name,
    `სტუდია: ${s.name}\nქალაქი: ${s.city}\nხელმძღვანელი: ${s.contactName}\nელფოსტა: ${s.email}\nტელეფონი: +${s.phone} (დადასტურებული)`,
  );
  return view(s, undefined, true);
}
